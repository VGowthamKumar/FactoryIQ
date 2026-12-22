import dotenv from 'dotenv';
import {fileURLToPath} from 'node:url';
dotenv.config({path:fileURLToPath(new URL('../.env',import.meta.url))});
export const config={port:Number(process.env.PORT)||5000,mongo:process.env.MONGO_URI||'mongodb://127.0.0.1:27017/factoryiq',secret:process.env.JWT_SECRET,origin:process.env.WEB_ORIGIN||'http://localhost:5173',production:process.env.NODE_ENV==='production'};
