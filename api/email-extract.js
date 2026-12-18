module.exports = async function handler(req,res){
 if(req.method!=="POST") return res.status(405).json({error:"Method not allowed"});
 const auth=req.headers.authorization||"";
 if(!auth.startsWith("Bearer ")) return res.status(401).json({error:"Sign in required"});
 try{
  const verify=await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL+"/auth/v1/user",{headers:{apikey:process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,Authorization:auth}});
  if(!verify.ok) return res.status(401).json({error:"Session expired. Please sign in again."});
 }catch{return res.status(503).json({error:"Authentication service unavailable"})}
 try{
  const {url}=req.body||{};
  if(!url) return res.status(400).json({error:"Website URL is required"});
  let parsed;try{parsed=new URL(url)}catch{return res.status(400).json({error:"Invalid website URL"})}
  if(!["http:","https:"].includes(parsed.protocol))return res.status(400).json({error:"Only public HTTP/HTTPS websites are supported"});
  if(parsed.username||parsed.password) return res.status(400).json({error:"Website URL must not contain credentials"});
  const dns=require("dns").promises, net=require("net");
  const host=parsed.hostname.toLowerCase();
  if(host==="localhost"||host.endsWith(".localhost")||host.endsWith(".local")||host==="metadata.google.internal")return res.status(400).json({error:"Private network addresses are not allowed"});
  const addresses=net.isIP(host)?[{address:host}]:await dns.lookup(host,{all:true,verbatim:true});
  const privateIP=ip=>{
   if(net.isIPv4(ip)){const p=ip.split(".").map(Number);return p[0]===0||p[0]===10||p[0]===127||p[0]>=224||(p[0]===100&&p[1]>=64&&p[1]<=127)||(p[0]===169&&p[1]===254)||(p[0]===172&&p[1]>=16&&p[1]<=31)||(p[0]===192&&(p[1]===168||(p[1]===0&&p[2]===0)))||(p[0]===198&&(p[1]===18||p[1]===19));}
   const v=ip.toLowerCase();return v==="::"||v==="::1"||v.startsWith("fc")||v.startsWith("fd")||v.startsWith("fe8")||v.startsWith("fe9")||v.startsWith("fea")||v.startsWith("feb")||v.startsWith("ff")||v.startsWith("::ffff:")&&privateIP(v.slice(7));
  };
  if(!addresses.length||addresses.some(x=>privateIP(x.address)))return res.status(400).json({error:"Private network addresses are not allowed"});
  const response=await fetch(parsed.toString(),{headers:{"User-Agent":"Mozilla/5.0 NOVYRA-EmailFinder/1.0"},signal:AbortSignal.timeout(12000),redirect:"error"});
  if(!response.ok)throw new Error("Website could not be accessed ("+response.status+")");
  const html=(await response.text()).slice(0,1500000);
  const found=new Set();
  for(const m of html.matchAll(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)){const e=m[0].replace(/[.,;:)]+$/,"");if(!/example\.|\.png$|\.jpg$/i.test(e))found.add(e.toLowerCase())}
  for(const m of html.matchAll(/mailto:([^"'?\s>]+)/gi)){const e=decodeURIComponent(m[1]).toLowerCase();if(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))found.add(e)}
  return res.status(200).json({emails:[...found].slice(0,20)});
 }catch(e){return res.status(200).json({emails:[],warning:e.message||"Could not inspect this website"})}
};