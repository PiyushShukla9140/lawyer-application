import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { ApiError } from "./ApiError";

const getS3Client = () => {
  const region = process.env.AWS_REGION;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;

  if (!region || !accessKeyId || !secretAccessKey) {
    throw new ApiError(500, "AWS S3 credentials are not properly configured in .env");
  }

  return new S3Client({
    region,
    credentials: { accessKeyId, secretAccessKey },
  });
};

export const uploadFileToS3 = async (
  localFilePath: string,
  originalName: string,
  mimeType: string,
  folder: string = "documents"
): Promise<{ key: string; url: string }> => {
  const bucketName = process.env.AWS_S3_BUCKET_NAME;
  if (!bucketName) {
    throw new ApiError(500, "AWS_S3_BUCKET_NAME is not configured in .env");
  }

  const s3 = getS3Client();
  const ext = path.extname(originalName);
  const uniqueName = `${crypto.randomUUID()}${ext}`;
  const key = `${folder}/${uniqueName}`;

  try {
    const fileBuffer = fs.readFileSync(localFilePath);

    await s3.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: key,
        Body: fileBuffer,
        ContentType: mimeType,
      })
    );

    const url = `https://${bucketName}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
    return { key, url };
  } catch (error: any) {
    throw new ApiError(500, error?.message || "Failed to upload file to AWS S3");
  } finally {
    // Always remove the temp file created by Multer
    if (fs.existsSync(localFilePath)) {
      fs.unlinkSync(localFilePath);
    }
  }
};

export const getSignedDownloadUrl = async (
  key: string,
  expiresInSeconds: number = 3600
): Promise<string> => {
  const bucketName = process.env.AWS_S3_BUCKET_NAME;
  if (!bucketName) {
    throw new ApiError(500, "AWS_S3_BUCKET_NAME is not configured in .env");
  }

  const s3 = getS3Client();
  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: key,
  });

  return getSignedUrl(s3, command, { expiresIn: expiresInSeconds });
};

export const deleteFileFromS3 = async (key: string): Promise<void> => {
  const bucketName = process.env.AWS_S3_BUCKET_NAME;
  if (!bucketName) return;

  const s3 = getS3Client();
  try {
    await s3.send(
      new DeleteObjectCommand({
        Bucket: bucketName,
        Key: key,
      })
    );
  } catch (error) {
    console.error(`Failed to delete S3 object (${key}):`, error);
  }
};
