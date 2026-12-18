module.exports = async function handler(req,res){
 if(req.method!=="POST") return res.status(405).json({error:"Method not allowed"});
 try{
  const {url}=req.body||{};
  if(!url) return res.status(400).json({error:"Website URL is required"});
  let parsed;try{parsed=new URL(url)}catch{return res.status(400).json({error:"Invalid website URL"})}
  if(!["http:","https:"].includes(parsed.protocol))return res.status(400).json({error:"Only public HTTP/HTTPS websites are supported"});
  const response=await fetch(parsed.toString(),{headers:{"User-Agent":"Mozilla/5.0 NOVYRA-EmailFinder/1.0"},signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw new Error("Website could not be accessed ("+response.status+")");
  const html=(await response.text()).slice(0,1500000);
  const found=new Set();
  for(const m of html.matchAll(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)){const e=m[0].replace(/[.,;:)]+$/,"");if(!/example\.|\.png$|\.jpg$/i.test(e))found.add(e.toLowerCase())}
  for(const m of html.matchAll(/mailto:([^"'?\s>]+)/gi)){const e=decodeURIComponent(m[1]).toLowerCase();if(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))found.add(e)}
  return res.status(200).json({emails:[...found].slice(0,20)});
 }catch(e){return res.status(200).json({emails:[],warning:e.message||"Could not inspect this website"})}
};