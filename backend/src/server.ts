import "dotenv/config"; // Must be at the very top
import app from "./app";
// ... connectDB and listen logic


import connectDB from "./db";
const port = process.env.PORT || 8000




// app.listen(port,()=>{
//     console.log(`The server is running on port ${port}`)
// })
// this step was done to ensure that server is running properly

connectDB().then(()=>{
    app.listen(port,()=>{
        console.log(`The server is running on port ${port}`)
    })
}).catch(
    (err)=>{
        console.log("MongoDB connection error!!", err);
    }
)
