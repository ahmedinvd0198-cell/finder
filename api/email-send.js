module.exports = async function handler(req,res){
 if(req.method!=="POST") return res.status(405).json({error:"Method not allowed"});
 const auth=req.headers.authorization||"";
 if(!auth.startsWith("Bearer ")) return res.status(401).json({error:"Sign in required"});
 try{
  const verify=await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL+"/auth/v1/user",{headers:{apikey:process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,Authorization:auth}});
  if(!verify.ok) return res.status(401).json({error:"Session expired. Please sign in again."});
 }catch{return res.status(503).json({error:"Authentication service unavailable"});}
 const {to,subject,text}=req.body||{};
 const validEmail=v=>typeof v==="string"&&v.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
 if(!validEmail(to)) return res.status(400).json({error:"A valid recipient email is required"});
 if(typeof subject!=="string"||!subject.trim()||subject.length>180) return res.status(400).json({error:"Subject is required (max 180 characters)"});
 if(typeof text!=="string"||!text.trim()||text.length>12000) return res.status(400).json({error:"Email message is required (max 12,000 characters)"});
 if(!process.env.GMAIL_USER||!process.env.GMAIL_APP_PASSWORD) return res.status(503).json({error:"Gmail sending is not configured"});
 try{
  const nodemailer=require("nodemailer");
  const transporter=nodemailer.createTransport({host:"smtp.gmail.com",port:465,secure:true,auth:{user:process.env.GMAIL_USER,pass:process.env.GMAIL_APP_PASSWORD.replace(/\s/g,"")}});
  const info=await transporter.sendMail({from:process.env.GMAIL_USER,to,subject:subject.trim(),text:text.trim()});
  return res.status(200).json({success:true,messageId:info.messageId});
 }catch(e){console.error("Gmail send failed:",e.message);return res.status(502).json({error:"Gmail could not send this email. Check the app password and Gmail SMTP access."});}
};
