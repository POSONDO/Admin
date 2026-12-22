import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, collection, getDocs, query, where } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
const app=initializeApp(firebaseConfig),db=getFirestore(app);
const $=s=>document.querySelector(s);
const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>'৳'+Number(v||0).toLocaleString('en-BD');
async function phoneHash(phone){
  const normalized=String(phone||'').replace(/\D/g,'');
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(normalized));
  return [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
function stepIndex(status){
  const s=String(status||'pending').toLowerCase();
  if(['cancelled','canceled','returned','return'].includes(s))return -1;
  if(['pending','new'].includes(s))return 0;
  if(['confirmed','processing','packed','ready to ship'].includes(s))return 1;
  if(['shipped','shipping','dispatched','in transit'].includes(s))return 2;
  if(['complete','completed','delivered'].includes(s))return 3;
  return 0;
}
function orderCard(o){
  const idx=stepIndex(o.status),cancel=idx===-1;
  const steps=['অর্ডার গ্রহণ','প্রসেসিং','কুরিয়ারে পাঠানো','ডেলিভারি সম্পন্ন'];
  return `<article class="track-order"><div class="track-order-head"><div><small>অর্ডার নম্বর</small><h3>${safe(o.orderId)}</h3></div><span class="track-status">${safe(o.status||'Pending')}</span></div><b>মোট: ${money(o.total)}</b>${cancel?`<p>এই অর্ডারটি ${safe(o.status)} করা হয়েছে।</p>`:`<div class="track-steps">${steps.map((x,i)=>`<div class="track-step ${i<=idx?'done':''}">${x}</div>`).join('')}</div>`}<div class="track-products">${(o.items||[]).map(it=>`<div class="track-product"><span><b>${safe(it.name||'পণ্য')}</b><br><small>পরিমাণ: ${Number(it.quantity||1)}${it.size?' • সাইজ: '+safe(it.size):''}</small></span></div>`).join('')}</div></article>`;
}
$('#trackingForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const out=$('#trackingResult'),btn=$('#trackingSubmit'),field=$('#trackingQuery');
  const value=field.value.trim();
  if(!value){out.innerHTML='<div class="track-error">মোবাইল নম্বর অথবা অর্ডার নম্বর লিখুন।</div>';return;}
  btn.disabled=true;btn.textContent='খোঁজা হচ্ছে…';out.innerHTML='<p>আপনার অর্ডার খোঁজা হচ্ছে…</p>';
  try{
    let snap;
    if(/^PG[\w-]+$/i.test(value)){
      const orderId=value.replace(/\s/g,'').toUpperCase();
      snap=await getDocs(query(collection(db,'publicTracking'),where('orderId','==',orderId)));
    }else{
      const hash=await phoneHash(value);
      snap=await getDocs(query(collection(db,'publicTracking'),where('phoneHash','==',hash)));
    }
    const orders=snap.docs.map(d=>d.data()).sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0));
    out.innerHTML=orders.length?orders.map(orderCard).join(''):'<div class="track-error">কোনো অর্ডার পাওয়া যায়নি। নম্বরটি ঠিক আছে কি না আবার পরীক্ষা করুন।</div>';
  }catch(err){
    console.error(err);
    out.innerHTML='<div class="track-error">ট্র্যাকিং করা যায়নি। Firestore Rules প্রকাশ করা হয়েছে কি না পরীক্ষা করুন।</div>';
  }finally{btn.disabled=false;btn.textContent='ট্র্যাক করুন';}
});
$('#year').textContent=new Date().getFullYear();
