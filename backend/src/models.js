import mongoose from 'mongoose';
import {modules,validationError} from '../../shared/modules.js';
const {Schema}=mongoose;
const userSchema=new Schema({name:{type:String,required:true,trim:true,maxlength:120},email:{type:String,required:true,unique:true,trim:true,lowercase:true},password:{type:String,required:true,select:false},role:{type:String,enum:['admin','employee','customer'],required:true},customer:{type:String,default:''},active:{type:Boolean,default:true}},{timestamps:true});
export const User=mongoose.model('User',userSchema);
export const RecordModels={};
for(const m of modules){
 const shape={code:{type:String,required:true,trim:true,maxlength:60},title:{type:String,required:true,trim:true,maxlength:200},customer:{type:String,required:true,trim:true,maxlength:120},status:{type:String,enum:m.statuses,required:true},visibility:{type:String,enum:['Customer','Internal'],default:'Customer'},archived:{type:Boolean,default:false},createdBy:{type:String,default:''},attachments:[{name:String,mime:String,size:Number,revision:String,fileId:{type:Schema.Types.ObjectId,ref:'Attachment'},addedAt:Date}],comments:[{author:String,message:String,at:Date}]};
 for(const f of m.fields)shape[f.key]=f.type==='number'?{type:Number,min:f.min??0,max:f.max??Number.MAX_SAFE_INTEGER,default:0}:f.type==='select'?{type:String,enum:f.options,default:f.options[0]}:{type:String,trim:true,maxlength:f.type==='textarea'?10000:300,default:''};
 const schema=new Schema(shape,{timestamps:true});
 schema.index({code:1,customer:1},{unique:true});
 schema.index({customer:1,archived:1});
 schema.pre('validate',function(next){const error=validationError(m.id,this);if(error)this.invalidate('status',error); next();});
 RecordModels[m.id]=mongoose.model('Resource_'+m.id.replaceAll('-','_'),schema,m.id.replaceAll('-','_'));
}
export const Attachment=mongoose.model('Attachment',new Schema({name:String,mime:String,data:Buffer},{timestamps:true}));
export const Audit=mongoose.model('AuditLog',new Schema({module:String,recordId:String,code:String,customer:String,visibility:String,action:String,actor:String,summary:String,at:{type:Date,default:Date.now}},{timestamps:true}));
export const SavedView=mongoose.model('SavedView',new Schema({userId:String,module:String,name:String,search:String,status:String,customer:String},{timestamps:true}));
export const NoticeRead=mongoose.model('NoticeRead',new Schema({userId:String,key:String},{timestamps:true}));
NoticeRead.schema.index({userId:1,key:1},{unique:true});
