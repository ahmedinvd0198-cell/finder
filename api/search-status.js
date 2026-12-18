module.exports = async function handler(req,res){
 if(req.method!=="GET"&&req.method!=="POST") return res.status(405).json({error:"Method not allowed"});
 const auth=req.headers.authorization||"";
 if(!auth.startsWith("Bearer ")) return res.status(401).json({error:"Sign in required"});
 try{
  const verify=await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL+"/auth/v1/user",{headers:{apikey:process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,Authorization:auth}});
  if(!verify.ok) return res.status(401).json({error:"Session expired. Please sign in again."});
 }catch{return res.status(503).json({error:"Authentication service unavailable"})}
 const token=process.env.APIFY_API_TOKEN;
 if(!token) return res.status(503).json({error:"APIFY_API_TOKEN is not configured"});
 try{
  const runId=String(req.method==="GET"?req.query?.runId:req.body?.runId||"");
  if(!/^[A-Za-z0-9_-]{5,80}$/.test(runId)) return res.status(400).json({error:"Invalid search run ID"});
  const response=await fetch("https://api.apify.com/v2/actor-runs/"+encodeURIComponent(runId)+"?token="+encodeURIComponent(token));
  const payload=await response.json();
  if(!response.ok) throw new Error(payload.error?.message||payload.message||"Could not read search status");
  const run=payload.data||payload;
  if(run.status==="FAILED"||run.status==="ABORTED"||run.status==="TIMED-OUT") return res.status(200).json({status:run.status,error:run.statusMessage||"Google Maps search did not complete"});
  if(run.status!=="SUCCEEDED") return res.status(200).json({status:run.status||"RUNNING"});
  const datasetId=run.defaultDatasetId;
  if(!datasetId) throw new Error("Search completed without a results dataset");
  const itemsResponse=await fetch("https://api.apify.com/v2/datasets/"+encodeURIComponent(datasetId)+"/items?token="+encodeURIComponent(token)+"&clean=true&format=json&limit=100");
  const items=await itemsResponse.json();
  if(!itemsResponse.ok) throw new Error("Could not retrieve search results");
  const results=(Array.isArray(items)?items:[]).map(x=>({
   google_place_id:x.placeId||x.place_id||x.cid||null,
   business_name:x.title||x.name||x.businessName||"",
   category:x.categoryName||x.category||x.primaryType||"",
   address:x.address||x.street||"",
   phone:x.phone||x.phoneUnformatted||x.phoneNumber||"",
   website_url:x.website||x.websiteUrl||"",
   google_maps_url:x.url||x.googleMapsUrl||"",
   rating:x.totalScore||x.rating||null,
   review_count:x.reviewsCount||x.reviews||null,
   email:x.email||null
  })).filter(x=>x.business_name);
  return res.status(200).json({status:"SUCCEEDED",results});
 }catch(e){return res.status(500).json({error:e.message||"Could not retrieve search results"})}
};