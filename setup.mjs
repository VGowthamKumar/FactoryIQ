import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
const file=new URL('./backend/.env',import.meta.url);
if(existsSync(file)){console.log('backend/.env already exists; left unchanged.');}
else{
 const example=readFileSync(new URL('./backend/.env.example',import.meta.url),'utf8');
 writeFileSync(file,example.replace('replace-with-a-long-random-secret-at-least-32-characters',randomBytes(48).toString('hex')),{mode:0o600});
 console.log('Created backend/.env with a random JWT secret.');
}
