module.exports = async function handler(req,res){
 if(req.method!=="POST") return res.status(405).json({error:"Method not allowed"});
 const auth=req.headers.authorization||"";
 if(!auth.startsWith("Bearer ")) return res.status(401).json({error:"Sign in required"});
 try{
  const verify=await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL+"/auth/v1/user",{headers:{apikey:process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,Authorization:auth}});
  if(!verify.ok) return res.status(401).json({error:"Session expired. Please sign in again."});
 }catch{return res.status(503).json({error:"Authentication service unavailable"})}
 const token=process.env.APIFY_API_TOKEN;
 if(!token) return res.status(503).json({error:"APIFY_API_TOKEN is not configured"});
 try{
  const {query,city,country,limit=20}=req.body||{};
  if(!query||!country) return res.status(400).json({error:"Business niche and country are required"});
  const searchString=[query,city,country].filter(Boolean).join(" ");
  const response=await fetch("https://api.apify.com/v2/acts/k-data-lab~google-maps-scraper/runs?token="+encodeURIComponent(token),{
   method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({searchStringsArray:[searchString],maxCrawledPlacesPerSearch:Math.min(Math.max(Number(limit)||20,1),100),language:"en"})
  });
  const payload=await response.json();
  if(!response.ok) throw new Error(payload.error?.message||payload.message||"Could not start Google Maps search");
  const run=payload.data||payload;
  if(!run.id) throw new Error("Search provider did not return a run ID");
  return res.status(202).json({runId:run.id,status:run.status||"READY"});
 }catch(e){return res.status(500).json({error:e.message||"Search failed"})}
};