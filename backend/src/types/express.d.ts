import { User } from '../models/user.model';
//Extend the standard Express Request object so standard middleware handlers recognize req.user. 
declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}