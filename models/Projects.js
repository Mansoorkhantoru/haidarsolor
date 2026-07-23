const mongoose = require("mongoose")


const projectSchema = new mongoose.Schema({
    name:{
        type:String,
        required:true,
        trim:true
    },
    projectPrice:{
        type:Number,
        required:true,

    },
    details:{
        type:String,
        required:true 
    },
    image:{
        type:String,
        required:true 
    },
    imagepublic:{
        type:String,
        required:true
    }
},{
    timestamps:true}
)
module.exports = mongoose.model("SolorProjects" , projectSchema)