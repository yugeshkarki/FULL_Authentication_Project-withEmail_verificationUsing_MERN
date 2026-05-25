import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken"
import userModel from "../models/userModel.js";
import transporter from "../config/nodemailer.js";

//register controller function
export const register= async (req, res)=>{
  const{name,email ,password}=req.body;

  if(!name ||!email ||!password){
    return res.json({sucess:false,message:"missing details"})
  }

  try{
   const existingUser= await userModel.findOne({email})

   if (existingUser){
    return res.json({success:false, message: "user already exists"})
   }

   const hashedPassword= await bcrypt.hash(password,10);
   const user=new userModel({name,email,password:hashedPassword});
   await user.save();

   const token= jwt.sign({id:user._id},
     process.env.JWT_SECRET,
     {expiresIn:'7d'}
    );
    
    res.cookie('token',token,{
        httpOnly:true,
        secure:process.env.NODE_ENV==='production',
        sameSite:process.env.NODE_ENV==='production' ? 'none': 'strict',
        maxAge:7 * 24 * 60 * 60 * 1000
    });

    //for sending welcome email
    const mailOptions={
      from:process.env.SENDER_EMAIL,
      to:email,
      subject:"Welcome to System",
      text:`welcome to this website.your account has been created from this email-id:${email}`
    }
    await transporter.sendMail(mailOptions)
    return res.json({suscess:true})
  }
  catch(error){
    res.json({success:false, message:error.message})
  }
};
//login controller function
 export const login= async(req,res)=>{
const {email,password}=req.body;

if(!email ||!password){
  return res.json({success: false, message:"email and password is required"})
}
try{
const user=await userModel.findOne({email});

if(!user){
  return res.json({success:false,message :"Invalid email"})
}

const isMatch=await bcrypt.compare(password,user.password);

if (!isMatch){
  return res.json({success:false,message:"Invalid password"})
}

const token= jwt.sign({id:user._id},
     process.env.JWT_SECRET,
     {expiresIn:'7d'}
    );
    
    res.cookie('token',token,{
        httpOnly:true,
        secure:process.env.NODE_ENV==='production',
        sameSite:process.env.NODE_ENV==='production' ? 'none': 'strict',
        maxAge:7 * 24 * 60 * 60 * 1000
    });
    return res.json({success:true});


}
catch(error){
return res.json({success:false,message:error.message})
}
};
//logout function 
  export const logout=async(req,res)=>{
    try {
      res.clearCookie('token',{
           httpOnly:true,
        secure:process.env.NODE_ENV==='production',
        sameSite:process.env.NODE_ENV==='production' ? 'none': 'strict'
      })
      return res.json({success:true,message:"logged out"});
      
    } catch (error) {
      return res.json({success:false,message:error.message});
    }
  };

    export const sendVerifyOtp= async(req,res)=>{
      try {
        const userId=req.body;

        const user= await userModel.findById(req.userId)

        if(user.isAccountVerified){
          return res.json({success:true,message:"Account already verified"})
        }
    
         const otp=String(Math.floor(100000 + Math.random()*900000))
        user.verifyOtp=otp;
        user.verifyOtpExpireAt= Date.now() + 24 * 60 * 60 * 1000

        await user.save();

         const mailOptions={
      from:process.env.SENDER_EMAIL,
      to:user.email,
      subject:"Account Verification OTP",
      text:`Your OTP is ${otp}. Verify your account using this OTP.`
   
    }
    await transporter.sendMail(mailOptions)
     return res.json({success:true,message:"Verification OTP Sent  On Email"})
      }
       catch (error) {
        return res.json({success:false,message:error.message});
      }
    };

     export const verifyEmail= async(req,res)=>{
       const userId=req.body;
       const { otp } = req.body;
       if(!userId || !otp){
        return res.json({success:false,message:"missing details"});
       }

       try {
            const user= await userModel.findById(req.userId)
            if(!user){
              return res.json({success:false,message:"User not found"})
            }

            if(user.verifyOtp==='' || user.verifyOtp!== otp){
              return res.json({success:false,message:"Invalid OTP"})
            }
        
            if(user.verifyOtpExpireAt<Date.now()){
              return res.json({success:false,message:"Token Expired"})
            }
           
            user.isAccountVerified=true;
            user.verifyOtp='';
            user.verifyOtpExpireAt=0;

            await user.save();
            return res.json({success:true,message:"Email verified successfully"})
       } 
       catch (error) {
        return res.json({success:false, message:error.message});
       }
     };

    //check if user is Authenticated
    export const isAuthenticated= async(req,res)=>{

    try {
      return res.json({success:true})
      
    } catch (error) {
      return res.json({success:false, message:error.message});
    }

    };
//send password reset OTP
    export const sendResetOtp= async(req, res)=>{
     const {email}=req.body;

     if(!email){
      return res.json({success:false,message:"email is required"})
     }
     try {
      const user= await userModel.findOne({email});
      if(!user){
        return res.json({success:false, message:"user not found"})
      }
       
         const otp=String(Math.floor(100000 + Math.random()*900000))
        user.resetOtp=otp;
        user.resetOtpExpiredAt= Date.now() + 15 *  60 * 1000

        await user.save();

         const mailOptions={
      from:process.env.SENDER_EMAIL,
      to:user.email,
      subject:"Password Rset OTP",
      text:`Your OTP for reseting a password  is ${otp}.Use this OTP to proceed with resetting your password.`
   
    }
    await transporter.sendMail(mailOptions)
 return res.json({success:true,message:" OTP Sent  On Your Email"})

     } catch (error) {
         return res.json({success:false, message:error.message});
     }
    };

    //Reset user password
    export const resetPassword= async(req,res)=>{

      const {email,otp,newPassword}= req.body;
      if(!email || !otp ||!newPassword){
        return res.json({success:false,message:"Email,OTP,newpassword is required"});
      }

      try {
        const user= await userModel.findOne({email});
        if(!user){
          return res.json({success:false,message:"user not found"})
        }
        
        if(user.resetOtp===''|| user.resetOtp!==otp){
            return res.json({success:false,message:"invalid OTP"})
        }
        if(user.resetOtpExpiredAt < Date.now()){
            return res.json({success:false,message:"OTP Expired"})
        }
        const hashedPassowrd= await bcrypt.hash(newPassword,10);
        user.password=hashedPassowrd;
        user.resetOtp='';
        user.resetOtpExpiredAt=0;

        await user.save();
        return res.json({success:true,message:"Password has been reset successfully"})

      } catch (error) {
        return res.json({success:false,message:error.message});
      }
    }