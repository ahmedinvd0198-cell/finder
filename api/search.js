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
  const response=await fetch("https://api.apify.com/v2/acts/k-data-lab~google-maps-scraper/run-sync-get-dataset-items?token="+encodeURIComponent(token)+"&clean=true&format=json",{
   method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({searchStringsArray:[searchString],maxCrawledPlacesPerSearch:Math.min(Math.max(Number(limit)||20,1),100),language:"en"})
  });
  const raw=await response.text();let data;try{data=JSON.parse(raw)}catch{throw new Error("Google Maps provider returned an unreadable response")};
  if(!response.ok) throw new Error(data.error||data.message||"Google Maps search provider failed");
  const results=(Array.isArray(data)?data:(data.items||data.results||[])).map(x=>({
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
  return res.status(200).json({results});
 }catch(e){return res.status(500).json({error:e.message||"Search failed"})}
};