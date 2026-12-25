import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, getDocs, getDoc, doc, addDoc, setDoc, updateDoc, deleteDoc, query, orderBy, limit, serverTimestamp, where } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getStorage, ref as storageRef, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js";
import { firebaseConfig, ADMIN_UIDS, STORE_NAME } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const state = { page:"dashboard", data:[], user:null };
try{const initialTheme=JSON.parse(localStorage.getItem("posondoDashboardTheme")||"{}");applyDashboardTheme(initialTheme.mode||"dark",initialTheme.accent||"emerald")}catch(e){applyDashboardTheme("dark","emerald")}
let inlineProductForm = false;
const titles = {
 dashboard:"Dashboard overview",products:"Product management",categories:"Category management",orders:"Order management",customers:"Customer management",inventory:"Inventory control",payments:"Payment management",expenses:"Expenses & accounts",delivery:"Delivery management",returns:"Returns & refunds",coupons:"Coupons & promotions",website:"Website content",reviews:"Product reviews",support:"Customer support",reports:"Reports & analytics",staff:"Staff & permissions",activity:"Admin activity log",settings:"Store settings"
};
const currency = n => "৳" + Number(n||0).toLocaleString("en-BD");
function orderItemsSummary(o){const items=Array.isArray(o.items)?o.items:Array.isArray(o.products)?o.products:[];if(!items.length)return '<span>পণ্যের তথ্য নেই</span>';const first=items[0]||{},src=first.selectedImageUrl||first.imageUrl||first.productImage||first.image||first.thumbnail||'';const names=items.slice(0,2).map(x=>safe(x.name||x.productName||x.title||'পণ্য')).join(', ');return `<div class="order-product-summary">${src?`<img src="${safe(src)}" alt="${safe(first.name||first.productName||'অর্ডারকৃত পণ্য')}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'">`:''}<span class="order-image-fallback" ${src?'style="display:none"':''}>▣</span><span><b>${names}</b>${items.length>1?`<small>সহ আরও ${items.length-1}টি পণ্য</small>`:''}<small>মোট ${items.reduce((n,x)=>n+Number(x.quantity||x.qty||1),0)}টি</small></span></div>`}
const dateText = v => { if(!v) return "—"; const d=v.toDate?v.toDate():new Date(v); return isNaN(d)? "—":d.toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"}); };
const safe = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(msg){const t=$("#toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2600)}
function showError(e){console.error(e);toast(e?.message||"Something went wrong");}
const routeInfo={
 "add-product":{base:"products",title:"Add Product"},"active-products":{base:"products",title:"Active Product",status:"Active"},"stock-out-products":{base:"products",title:"Stock Out Product",stockOut:true},
 "main-categories":{base:"categories",title:"Main Category",categoryType:"main"},"sub-categories":{base:"categories",title:"Sub Category",categoryType:"sub"},
 "pending-orders":{base:"orders",title:"Pending Order",status:"Pending"},"processing-orders":{base:"orders",title:"Processing Order",status:"Processing"},"shipping-orders":{base:"orders",title:"Shipping",status:"Shipped"},"complete-orders":{base:"orders",title:"Complete",status:"Complete"},"return-orders":{base:"orders",title:"Return",status:"Returned"},"cancel-orders":{base:"orders",title:"Cancel",status:"Cancelled"},
 "new-customers":{base:"customers",title:"New Customer",segment:"new"},"regular-customers":{base:"customers",title:"Regular Customer",segment:"regular"},
 "payment-accounts":{base:"payments",title:"Payment Accounts"},"payment-requests":{base:"payments",title:"Payment Requests",status:"Pending"},"payment-approve":{base:"payments",title:"Approve Payments",status:"Approved"},"payment-complete":{base:"payments",title:"Complete Payments",status:"Complete"},"payment-cancel":{base:"payments",title:"Cancel Payments",status:"Cancelled"},
 "income":{base:"expenses",title:"Income"},"expense":{base:"expenses",title:"Expense"},"profit-loss":{base:"reports",title:"Profit & Loss"},"low-stock":{base:"inventory",title:"Low Stock",lowStock:true},"stock-history":{base:"inventory",title:"Stock History"},
 "sales-report":{base:"reports",title:"Sales Report"},"products-report":{base:"reports",title:"Products Report"},"orders-report":{base:"reports",title:"Orders Report"},"finance-report":{base:"reports",title:"Finance Report"},
 "offers":{base:"coupons",title:"Offers"},"flash-sale":{base:"coupons",title:"Flash Sale"},"support-messages":{base:"support",title:"Messages"},"complaints":{base:"support",title:"Complaints"},"support-returns":{base:"returns",title:"Returns"},
 "admin-settings":{base:"admin-settings",title:"Admin"},"website-logo":{base:"website-logo",title:"Logo"},"website-slider":{base:"website-slider",title:"Slider"},"website-banner":{base:"website-banner",title:"Banner"},"website-homepage":{base:"website-homepage",title:"Homepage"},"website-pages":{base:"website-pages",title:"Pages"},"website-tag":{base:"website-tag",title:"Tag"},"website-themes":{base:"website-themes",title:"Themes"}
};
function setPage(page){const info=routeInfo[page]||{base:page,title:titles[page]||page};state.route=page;state.routeInfo=info;state.page=info.base;$("#pageTitle").textContent=info.title;$("#crumbPage").textContent=info.title;$$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===page));$$('.sub-menu button').forEach(b=>b.classList.toggle('selected',b.dataset.page===page));$$('.nav-group').forEach(g=>g.classList.toggle('expanded',!!g.querySelector(`[data-page="${page}"]`)));$("#sidebar").classList.remove("open");renderPage();}

async function getRows(name, max=150){const snap=await getDocs(query(collection(db,name),limit(max)));return snap.docs.map(d=>({id:d.id,...d.data()}));}
function stat(label,value,icon,note="Updated from store data"){return `<div class="stat-card"><div class="stat-top"><span>${label}</span><span class="stat-icon">${icon}</span></div><div class="stat-value">${value}</div><div class="stat-note">${note}</div></div>`}
function pageHead(title,desc,action=""){return `<div class="page-head"><div><h3>${title}</h3><p>${desc}</p></div><div class="actions">${action}</div></div>`}
function tableCard(title,headers,rows,search=true){return `<div class="table-card"><div class="table-toolbar"><h3>${title}</h3>${search?'<input class="search-input" id="tableSearch" placeholder="Search records...">':''}</div><div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${rows||`<tr><td colspan="${headers.length}"><div class="empty"><strong>No records found</strong>Records will appear here when added.</div></td></tr>`}</tbody></table></div></div>`}
function statusBadge(s){const x=String(s||"Pending").toLowerCase();let c=["complete","delivered","active","approved","paid"].includes(x)?"success":["pending","processing","requested"].includes(x)?"warning":["cancel","cancelled","inactive","rejected","returned"].includes(x)?"danger":"info";return `<span class="badge ${c}">${safe(s||"Pending")}</span>`}
function modal(title,body,submitText="Save"){ if(inlineProductForm){ $("#modalRoot").innerHTML=""; $("#pageContent").innerHTML=pageHead(title,"Enter product information and save it to your catalogue.",`<button type="button" class="btn secondary" id="inlineCancel">← Back to products</button>`)+`<div class="panel"><form id="modalForm">${body}<div class="modal-foot"><button type="button" class="btn secondary" id="inlineCancelBottom">Cancel</button><button class="btn primary" type="submit">${submitText}</button></div></form></div>`; inlineProductForm=false; [$("#inlineCancel"),$("#inlineCancelBottom")].forEach(b=>b.onclick=()=>setPage("products")); return; } $("#modalRoot").innerHTML=`<div class="modal-backdrop"><div class="modal"><div class="modal-head"><h3>${title}</h3><button class="icon-btn" id="modalClose">×</button></div><form id="modalForm"><div class="modal-body">${body}</div><div class="modal-foot"><button type="button" class="btn secondary" id="modalCancel">Cancel</button><button class="btn primary" type="submit">${submitText}</button></div></form></div></div>`;$("#modalClose").onclick=$("#modalCancel").onclick=()=>$("#modalRoot").innerHTML="";}
function field(label,name,placeholder="",type="text",value=""){return `<div class="field"><label>${label}</label><input name="${name}" type="${type}" placeholder="${placeholder}" value="${safe(value)}"></div>`}
function selectField(label,name,opts,value=""){return `<div class="field"><label>${label}</label><select name="${name}">${opts.map(x=>`<option ${x===value?"selected":""}>${x}</option>`).join("")}</select></div>`}
async function uploadImage(file,folder){if(!file)return "";const r=storageRef(storage,`${folder}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`);await uploadBytes(r,file);return await getDownloadURL(r)}
function bindSearch(){const s=$("#tableSearch");if(s)s.addEventListener("input",()=>{$$("tbody tr").forEach(r=>r.style.display=r.innerText.toLowerCase().includes(s.value.toLowerCase())?"":"none")})}
async function dashboard(){let [products,orders,customers,payments,expenses,supportTickets]=await Promise.all(["products","orders","customers","payments","expenses","supportTickets"].map(n=>getRows(n,500).catch(()=>[])));state.data={products,orders,customers,payments,expenses,supportTickets};const openTickets=supportTickets.filter(t=>String(t.status||"Open").toLowerCase()!=="resolved").length;const otEl=$("#openTicketCount");if(otEl)otEl.textContent=openTickets;const totalSales=orders.filter(o=>["complete","delivered","completed"].includes(String(o.status||"").toLowerCase())).reduce((a,o)=>a+Number(o.total||o.totalAmount||o.grandTotal||0),0);const pending=orders.filter(o=>["pending","new"].includes(String(o.status||"").toLowerCase())).length;const low=products.filter(p=>Number(p.stock??p.quantity??0)<=5).length;$("#pendingCount").textContent=pending;
const recent=orders.slice(0,6).map(o=>`<tr><td><b>${safe(o.orderId||o.id.slice(0,8))}</b></td><td>${safe(o.customerName||o.name||"Customer")}</td><td>${currency(o.total||o.totalAmount||0)}</td><td>${statusBadge(o.status)}</td><td>${dateText(o.createdAt||o.date)}</td></tr>`).join("");
$("#pageContent").innerHTML=pageHead("Good to see you again","Here is what is happening with your store today.",'<button class="btn secondary" id="dashRefresh">↻ Refresh data</button>')+
`<div class="stats-grid">${stat("Completed sales",currency(totalSales),"৳","Based on completed orders")}${stat("Total orders",orders.length,"▣","All recorded orders")}${stat("Products",products.length,"▤","Products in catalogue")}${stat("Customers",customers.length,"♙","Registered customers")}${stat("Pending orders",pending,"◷","Require attention")}${stat("Low stock items",low,"⚠","Stock quantity ≤ 5")}${stat("Payment records",payments.length,"৳","Payment entries")}${stat("Expense records",expenses.length,"↗","Recorded expenses")}</div>
<div class="dashboard-grid"><div class="panel"><div class="panel-head"><h3>Store performance</h3><span>Order volume snapshot</span></div><div class="chart-placeholder">${[36,52,44,67,58,83,62,92,73,100,78,88].map((v,i)=>`<div class="bar-wrap"><div class="bar ${i%3===0?"alt":""}" style="height:${v}%"></div><div class="bar" style="height:${Math.max(8,v-22)}%"></div></div>`).join("")}</div><div class="chart-labels"><span>Jan</span><span>Feb</span><span>Mar</span><span>Apr</span><span>May</span><span>Jun</span><span>Jul</span><span>Aug</span><span>Sep</span><span>Oct</span><span>Nov</span><span>Dec</span></div><p class="stat-note">Visual placeholder. Connect date-filtered aggregation for accurate period charts.</p></div><div class="panel"><div class="panel-head"><h3>Order status mix</h3><span>All orders</span></div><div class="donut-wrap"><div class="donut"></div><div class="legend"><span><i style="background:#20c997"></i>Complete</span><span><i style="background:#5b9df5"></i>Processing</span><span><i style="background:#e8b75b"></i>Pending</span><span><i style="background:#ed7880"></i>Cancelled</span></div></div></div></div>
${tableCard("Recent orders",["ORDER ID","CUSTOMER","TOTAL","STATUS","DATE"],recent,false)}`;
$("#dashRefresh").onclick=()=>renderPage();}
async function listPage(page){
 const map={products:["products","Products","Manage your product catalogue.",["Product","SKU","Price","Stock","Status"],p=>`<tr><td><div class="product-cell"><div class="product-thumb">${p.imageUrl?`<img src="${safe(p.imageUrl)}">`:"▣"}</div><b>${safe(p.name||"Untitled")}</b></div></td><td>${safe(p.sku||"—")}</td><td>${currency(p.salePrice||p.price)}</td><td>${p.stock??p.quantity??0}</td><td>${statusBadge(p.status||"Active")}</td><td><div class="row-actions"><button class="tiny-btn" data-edit="${p.id}">Edit</button><button class="tiny-btn" data-delete="${p.id}">Delete</button></div></td></tr>`],
 categories:["categories","Categories","Organise main categories and subcategories.",["Category","Parent","Status"],p=>`<tr><td><b>${safe(p.name)}</b></td><td>${safe(p.parent||p.parentName||"Main category")}</td><td>${statusBadge(p.status||"Active")}</td><td><div class="row-actions"><button class="tiny-btn" data-edit="${p.id}">Edit</button><button class="tiny-btn" data-delete="${p.id}">Delete</button></div></td></tr>`],
 orders:["orders","Orders","Review orders, inspect customer details and update fulfilment status.",["Order ID","Ordered product","Customer","Phone","Total","Status","Date"],p=>`<tr><td><b>${safe(p.orderId||p.id)}</b></td><td>${orderItemsSummary(p)}</td><td>${safe(p.customerName||p.name||p.customer?.name||"—")}</td><td>${safe(p.phone||p.customerPhone||p.customer?.phone||"—")}</td><td>${currency(p.total||p.totalAmount||p.grandTotal||0)}</td><td><select class="select-small" data-status="${p.id}">${["Pending","Confirmed","Processing","Shipped","Complete","Cancelled","Returned"].map(s=>`<option ${String(p.status).toLowerCase()===s.toLowerCase()?"selected":""}>${s}</option>`).join("")}</select></td><td>${dateText(p.createdAt||p.date)}</td><td><div class="row-actions"><button class="tiny-btn" data-view-order="${p.id}">Details</button><button class="tiny-btn" data-delete="${p.id}">Delete</button></div></td></tr>`],
 customers:["customers","Customers","Customer directory and contact details.",["Name","Phone","Email","Orders","Joined"],p=>`<tr><td><b>${safe(p.name||p.fullName||"Customer")}</b></td><td>${safe(p.phone||"—")}</td><td>${safe(p.email||"—")}</td><td>${p.orderCount||0}</td><td>${dateText(p.createdAt)}</td><td><button class="tiny-btn" data-delete="${p.id}">Delete</button></td></tr>`],
 payments:["payments","Payments","Payment requests and transaction records.",["Transaction","Customer","Method","Amount","Status","Date"],p=>`<tr><td>${safe(p.transactionId||p.id)}</td><td>${safe(p.customerName||"—")}</td><td>${safe(p.method||p.paymentMethod||"—")}</td><td>${currency(p.amount)}</td><td>${statusBadge(p.status)}</td><td>${dateText(p.createdAt)}</td><td><button class="tiny-btn" data-delete="${p.id}">Delete</button></td></tr>`],
 expenses:["expenses","Expenses & accounts","Record business expenses for financial reporting.",["Title","Category","Amount","Date","Note"],p=>`<tr><td><b>${safe(p.title||p.name)}</b></td><td>${safe(p.category||"Other")}</td><td>${currency(p.amount)}</td><td>${dateText(p.date||p.createdAt)}</td><td>${safe(p.note||"—")}</td><td><button class="tiny-btn" data-delete="${p.id}">Delete</button></td></tr>`],
 inventory:["products","Inventory","Monitor stock levels and catalogue availability.",["Product","SKU","Stock","Purchase price","Status"],p=>`<tr><td><b>${safe(p.name)}</b></td><td>${safe(p.sku||"—")}</td><td>${p.stock??p.quantity??0}</td><td>${currency(p.purchasePrice)}</td><td>${Number(p.stock??p.quantity??0)<=5?'<span class="badge warning">Low stock</span>':'<span class="badge success">In stock</span>'}</td><td><button class="tiny-btn" data-edit="${p.id}">Update</button></td></tr>`],
 delivery:["deliveries","Delivery management","Courier details and parcel tracking records.",["Order","Courier","Tracking ID","Status","Date"],p=>`<tr><td>${safe(p.orderId||"—")}</td><td>${safe(p.courier||"—")}</td><td>${safe(p.trackingId||"—")}</td><td>${statusBadge(p.status)}</td><td>${dateText(p.createdAt)}</td><td><button class="tiny-btn" data-delete="${p.id}">Delete</button></td></tr>`],
 returns:["returns","Returns & refunds","Review returned parcels and refund requests.",["Order","Customer","Reason","Refund","Status"],p=>`<tr><td>${safe(p.orderId||"—")}</td><td>${safe(p.customerName||"—")}</td><td>${safe(p.reason||"—")}</td><td>${currency(p.refundAmount)}</td><td>${statusBadge(p.status)}</td><td><button class="tiny-btn" data-delete="${p.id}">Delete</button></td></tr>`],
 coupons:["coupons","Coupons & promotions","Create and manage discount codes.",["Code","Discount","Type","Usage limit","Status"],p=>`<tr><td><b>${safe(p.code)}</b></td><td>${safe(p.discount)}</td><td>${safe(p.type||"Percent")}</td><td>${safe(p.usageLimit||"—")}</td><td>${statusBadge(p.status||"Active")}</td><td><button class="tiny-btn" data-delete="${p.id}">Delete</button></td></tr>`],
 reviews:["reviews","Product reviews","Moderate customer product reviews.",["Customer","Product","Rating","Review","Status"],p=>`<tr><td>${safe(p.customerName||"—")}</td><td>${safe(p.productName||"—")}</td><td>${"★".repeat(Math.min(5,Number(p.rating)||0))}</td><td>${safe(p.comment||"—")}</td><td>${statusBadge(p.status||"Pending")}</td><td><button class="tiny-btn" data-delete="${p.id}">Delete</button></td></tr>`],
 support:["supportTickets","Customer support","Customer messages, replies and support tickets.",["Ticket","Customer","Phone","Subject / Problem","Status","Date"],p=>`<tr><td><b>${safe(p.ticketId||p.id)}</b></td><td>${safe(p.customerName||"—")}</td><td>${safe(p.phone||"—")}</td><td>${safe(p.subject||"—")}<small style="display:block;color:var(--muted);max-width:240px;white-space:normal">${safe(p.message||"")}</small></td><td>${statusBadge(p.status||"Open")}</td><td>${dateText(p.createdAt)}</td><td><div class="row-actions"><button class="tiny-btn" data-reply="${p.id}">View / Reply</button><button class="tiny-btn" data-delete="${p.id}">Delete</button></div></td></tr>`],
 staff:["admins","Staff & permissions","Admin users and assigned roles.",["Name","Email","Role","UID"],p=>`<tr><td>${safe(p.name||"Admin")}</td><td>${safe(p.email||"—")}</td><td>${safe(p.role||"Staff")}</td><td>${safe(p.uid||p.id)}</td></tr>`],
 activity:["activityLogs","Admin activity log","Audit trail of administrative changes.",["Action","Module","Admin UID","Date"],p=>`<tr><td>${safe(p.action)}</td><td>${safe(p.module)}</td><td>${safe(p.adminUid)}</td><td>${dateText(p.createdAt)}</td></tr>`]
 };
 const cfg=map[page]; if(!cfg)return settingsPage(page);
 const [col,title,desc,headers,rowFn]=cfg;
 let rows=[];try{state.data=await getRows(col);rows=state.data}catch(e){showError(e)}
 const addable=["products","categories","payments","expenses","delivery","returns","coupons"].includes(page);
 const action=addable?`<button class="btn primary" id="addRecord">＋ Add ${page==="products"?"product":page==="categories"?"category":page==="expenses"?"expense":page==="delivery"?"delivery record":page==="returns"?"return":page==="coupons"?"coupon":"payment"}</button>`:"";
 const head=pageHead(title,desc,action);
 const header=["products","categories","orders","payments","inventory","delivery","returns","coupons","reviews","support"].includes(page)?[...headers,"ACTION"]:headers;
 const html=rows.map(rowFn).join("");
 const orderFilters=page==="orders"?`<div class="filter-row" style="margin:0 0 12px"><label class="muted">Filter status</label><select id="orderStatusFilter" class="select-small"><option value="all">All orders</option>${["Pending","Confirmed","Processing","Shipped","Complete","Cancelled","Returned"].map(v=>`<option>${v}</option>`).join("")}</select><span class="muted">Change status directly in the table or open Details.</span></div>`:"";
 $("#pageContent").innerHTML=head+orderFilters+tableCard(title,header,html);
 bindSearch();
 if(page==="orders")$("#orderStatusFilter").onchange=e=>{$$("tbody tr").forEach(r=>{const sel=r.querySelector("[data-status]");r.style.display=e.target.value==="all"||sel?.value.toLowerCase()===e.target.value.toLowerCase()?"":"none"})};
 if(addable)$("#addRecord").onclick=()=>openRecordModal(page);
 $$("[data-view-order]").forEach(b=>b.onclick=()=>viewOrderDetails(state.data.find(x=>x.id===b.dataset.viewOrder)));
 if(page==="support")$$("[data-reply]").forEach(b=>b.onclick=()=>openSupportReply(state.data.find(x=>x.id===b.dataset.reply)));
 $$("[data-delete]").forEach(b=>b.onclick=()=>deleteRecord(col,b.dataset.delete));
 $$("[data-edit]").forEach(b=>b.onclick=()=>openRecordModal(page,state.data.find(x=>x.id===b.dataset.edit)));
 $$("[data-status]").forEach(s=>s.onchange=async()=>{try{await updateDoc(doc(db,"orders",s.dataset.status),{status:s.value,updatedAt:serverTimestamp()});
const changedOrder=state.data.find(x=>x.id===s.dataset.status);
if(changedOrder?.orderId){
 const publicRows=await getDocs(query(collection(db,"publicTracking"),where("orderId","==",changedOrder.orderId)));
 await Promise.all(publicRows.docs.map(row=>updateDoc(doc(db,"publicTracking",row.id),{status:s.value})));
}
await logActivity("Update order status","orders");toast("Order status updated")}catch(e){showError(e)}});
}
async function openRecordModal(page,record=null,inline=false){
 inlineProductForm = inline && page === "products";
 const configs={
  products:{title:"Product",fields:[["Product name","name"],["SKU / Product code","sku"],["Regular price","regularPrice","number"],["Sale price","salePrice","number"],["Purchase price","purchasePrice","number"],["Stock quantity","stock","number"],["Size (comma separated)","sizes"],["Color (comma separated)","colors"],["Description","description","textarea"],["Status","status","select",["Active","Inactive"]]]},
  categories:{title:"Category",fields:[]},
  payments:{title:"Payment",fields:[["Customer name","customerName"],["Transaction ID","transactionId"],["Payment method","method"],["Amount","amount","number"],["Status","status","select",["Pending","Approved","Complete","Cancelled"]]]},
  expenses:{title:"Expense",fields:[["Expense title","title"],["Category","category"],["Amount","amount","number"],["Date","date","date"],["Note","note","textarea"]]},
  delivery:{title:"Delivery record",fields:[["Order ID","orderId"],["Courier","courier"],["Tracking ID","trackingId"],["Status","status","select",["Pending","Shipped","Delivered","Returned"]]]},
  returns:{title:"Return request",fields:[["Order ID","orderId"],["Customer name","customerName"],["Reason","reason"],["Refund amount","refundAmount","number"],["Status","status","select",["Pending","Approved","Rejected","Refunded"]]]},
  coupons:{title:"Coupon",fields:[["Coupon code","code"],["Discount value","discount","number"],["Discount type","type","select",["Percent","Fixed"]],["Usage limit","usageLimit","number"],["Status","status","select",["Active","Inactive"]]]}
 };
 const c=configs[page]; if(!c)return;
 let html='<div class="form-grid">';
 if(page==="categories"){
   const cats=await getRows("categories").catch(()=>[]);
   const mainCats=cats.filter(x=>!x.parentId&&!x.parent);
   const parentOptions=mainCats.map(x=>`<option value="${safe(x.id)}" ${record?.parentId===x.id?'selected':''}>${safe(x.name)}</option>`).join("");
   html+=`<div class="field"><label>ক্যাটাগরির ধরন</label><select name="categoryType" id="categoryType"><option value="main" ${!record?.parentId?'selected':''}>Main Category</option><option value="sub" ${record?.parentId?'selected':''}>Sub Category</option></select></div><div class="field" id="parentCategoryWrap"><label>Main Category নির্বাচন</label><select name="parentId" id="parentCategory"><option value="">Select main category</option>${parentOptions}</select></div><div class="field full"><label>Category name</label><input name="name" required value="${safe(record?.name||'')}" placeholder="Category name"></div><div class="field full"><label>Image URL (optional)</label><input name="imageUrl" value="${safe(record?.imageUrl||'')}" placeholder="https://..."></div><div class="field"><label>Status</label><select name="status"><option ${record?.status==='Inactive'?'':'selected'}>Active</option><option ${record?.status==='Inactive'?'selected':''}>Inactive</option></select></div>`;
 } else {
   for(const [label,name,type,opts] of c.fields){
     const val=record?.[name]??""; const cls=type==="textarea"?"field full":"field"; let control="";
     if(type==="textarea")control=`<textarea name="${name}">${safe(val)}</textarea>`;
     else if(type==="select")control=`<select name="${name}">${opts.map(o=>`<option ${o===val?'selected':''}>${o}</option>`).join("")}</select>`;
     else control=`<input name="${name}" type="${type||'text'}" value="${safe(val)}" ${type==="number"?'step="any"':''}>`;
     html+=`<div class="${cls}"><label>${label}</label>${control}</div>`;
   }
   if(page==="products"){
     const cats=await getRows("categories").catch(()=>[]); const mains=cats.filter(x=>!x.parentId&&!x.parent);
     html+=`<div class="field"><label>Main category</label><select name="category" id="productMainCategory"><option value="">Select main category</option>${mains.map(x=>`<option value="${safe(x.name)}" data-id="${safe(x.id)}" ${record?.category===x.name?'selected':''}>${safe(x.name)}</option>`).join("")}</select></div><div class="field"><label>Subcategory</label><select name="subcategory" id="productSubCategory"><option value="">Select subcategory</option></select></div>`;
     const imgs=(record?.images?.length?record.images:(record?.imageUrl?[record.imageUrl]:[""]));
     html+=`<div class="field full"><label>Product image links</label><div id="imageLinkList">${imgs.map((url,i)=>`<div class="image-link-row" style="display:flex;gap:8px;margin-bottom:8px"><input name="imageUrls" type="url" placeholder="https://image-url.jpg" value="${safe(url)}" style="flex:1"><button type="button" class="tiny-btn image-add" title="Add image link">${i===0?'+':'−'}</button></div>`).join("")}</div><small class="muted">প্রথমে একটি ছবির লিংক দিন। আরও ছবি যোগ করতে + চাপুন।</small></div>`;
   }
 }
 html+='</div>';
 modal(`${record?"Edit":"Add"} ${c.title}`,html,record?"Update":"Save");
 if(page==="categories"){
   const typeEl=$("#categoryType"),wrap=$("#parentCategoryWrap");
   const sync=()=>wrap.style.display=typeEl.value==="sub"?"block":"none";
   typeEl.onchange=sync;sync();
 }
 if(page==="products"){
   const cats=await getRows("categories").catch(()=>[]); const main=$("#productMainCategory"),sub=$("#productSubCategory");
   const fillSub=()=>{const chosen=main.options[main.selectedIndex];const id=chosen?.dataset.id;const items=cats.filter(x=>x.parentId===id||x.parent===chosen?.value);sub.innerHTML='<option value="">Select subcategory</option>'+items.map(x=>`<option value="${safe(x.name)}" ${record?.subcategory===x.name?'selected':''}>${safe(x.name)}</option>`).join("")};
   main.onchange=fillSub;fillSub();
   $("#imageLinkList").addEventListener("click",e=>{const b=e.target.closest("button.image-add");if(!b)return;const rows=$$("#imageLinkList .image-link-row");if(b.textContent.trim()==="+"){b.textContent="−";const row=document.createElement("div");row.className="image-link-row";row.style="display:flex;gap:8px;margin-bottom:8px";row.innerHTML='<input name="imageUrls" type="url" placeholder="https://image-url.jpg" style="flex:1"><button type="button" class="tiny-btn image-add">+</button>';$("#imageLinkList").appendChild(row)}else if(rows.length>1)b.closest(".image-link-row").remove()});
 }
 $("#modalForm").onsubmit=async e=>{
   e.preventDefault();const fd=new FormData(e.currentTarget);const data={};
   try{
     if(page==="categories"){
       const type=fd.get("categoryType"),parentId=type==="sub"?String(fd.get("parentId")||""):"";
       if(type==="sub"&&!parentId){toast("Select a main category first");return}
       const parent=parentId? (await getDoc(doc(db,"categories",parentId))).data()?.name||"":"";
       Object.assign(data,{name:String(fd.get("name")||"").trim(),parentId,parent,status:fd.get("status"),imageUrl:fd.get("imageUrl")||""});
     }else{
       c.fields.forEach(x=>{const v=fd.get(x[1]);data[x[1]]=x[2]==="number"?(v===""?0:Number(v)):v});
       if(page==="products"){
         data.category=String(fd.get("category")||"");
         data.subcategory=String(fd.get("subcategory")||"");
         data.images=[...fd.getAll("imageUrls")].map(x=>String(x).trim()).filter(Boolean);
         data.imageUrl=data.images[0]||"";
       }
     }
     const col=page==="delivery"?"deliveries":page==="inventory"?"products":page;
     if(record)await updateDoc(doc(db,col,record.id),{...data,updatedAt:serverTimestamp()});
     else await addDoc(collection(db,col),{...data,createdAt:serverTimestamp()});
     await logActivity(`${record?"Edit":"Add"} ${c.title}`,page);$("#modalRoot").innerHTML="";toast(`${c.title} saved`);if(inline) setPage("products"); else renderPage();
   }catch(err){showError(err)}
 };
}
function viewOrderDetails(o){
 if(!o)return;const items=Array.isArray(o.items)?o.items:Array.isArray(o.products)?o.products:[];
 const itemRows=items.map(i=>`<tr><td style="display:flex;align-items:center;gap:9px">${i.imageUrl||i.selectedImageUrl?`<img src="${safe(i.imageUrl||i.selectedImageUrl)}" alt="" style="width:54px;height:54px;object-fit:contain;border:1px solid var(--border);border-radius:7px;background:#fff">`:''}<span>${safe(i.name||i.productName||i.title||'Product')}<small style="display:block;color:var(--muted)">${safe([i.size&&'সাইজ: '+i.size,i.color&&'রং: '+i.color].filter(Boolean).join(' • '))}</small></span></td><td>${safe(i.quantity||i.qty||1)}</td><td>${currency(i.price||i.salePrice||0)}</td><td>${currency((Number(i.price||i.salePrice||0))*(Number(i.quantity||i.qty||1)))}</td></tr>`).join('');
 const customer=o.customer||{};const address=o.address||o.shippingAddress||customer.address||'—';
 const details=`<div class="form-grid"><div class="field"><label>Order ID</label><div>${safe(o.orderId||o.id)}</div></div><div class="field"><label>Order date</label><div>${dateText(o.createdAt||o.date)}</div></div><div class="field"><label>Customer</label><div>${safe(o.customerName||o.name||customer.name||'—')}</div></div><div class="field"><label>Phone</label><div>${safe(o.phone||o.customerPhone||customer.phone||'—')}</div></div><div class="field"><label>District</label><div>${safe(o.district||'—')}</div></div><div class="field"><label>Thana / Upazila</label><div>${safe(o.thana||'—')}</div></div><div class="field full"><label>Delivery address</label><div>${safe(o.deliveryAddress|| (typeof address==='string'?address:JSON.stringify(address)))}</div></div><div class="field full"><label>Payment method</label><div>${safe(o.paymentMethod||o.method||'—')}</div></div><div class="field"><label>Payment status</label><div>${safe(o.paymentStatus||'—')}</div></div><div class="field"><label>Subtotal</label><div>${currency(o.subtotal||o.subTotal||0)}</div></div><div class="field"><label>Delivery charge</label><div>${currency(o.deliveryCharge||o.shippingCost||0)}</div></div><div class="field"><label>Total</label><div><b>${currency(o.total||o.totalAmount||o.grandTotal||0)}</b></div></div><div class="field full"><label>Customer comment</label><div>${safe(o.customerNote||o.note||'—')}</div></div></div><h4 style="margin:12px 0">Order items</h4><div class="table-wrap"><table><thead><tr><th>Product / Selected image</th><th>Qty</th><th>Price</th><th>Amount</th></tr></thead><tbody>${itemRows||'<tr><td colspan="4">No item breakdown found in this order record.</td></tr>'}</tbody></table></div>`;
 $("#modalRoot").innerHTML=`<div class="modal-backdrop"><div class="modal"><div class="modal-head"><h3>Order details · ${safe(o.orderId||o.id)}</h3><button class="icon-btn" id="modalClose">×</button></div><div class="modal-body">${details}</div><div class="modal-foot"><button class="btn secondary" id="modalCancel">Close</button></div></div></div>`;
 $("#modalClose").onclick=$("#modalCancel").onclick=()=>$("#modalRoot").innerHTML="";
}
function openSupportReply(ticket){if(!ticket)return;const phone=String(ticket.phone||'').replace(/\D/g,'');const waPhone=phone.startsWith('0')?'88'+phone:phone;const reply=safe(ticket.adminReply||'');const waText=encodeURIComponent(`POSONDO GHOR Support\nটিকিট: ${ticket.ticketId||ticket.id}\n${ticket.adminReply||'আপনার সমস্যাটি আমরা দেখছি।'}`);const waUrl=waPhone?`https://wa.me/${waPhone}?text=${waText}`:'#';$('#modalRoot').innerHTML=`<div class="modal-backdrop"><div class="modal"><div class="modal-head"><h3>Support ticket · ${safe(ticket.ticketId||ticket.id)}</h3><button class="icon-btn" id="modalClose">×</button></div><form id="supportReplyForm"><div class="modal-body"><div class="form-grid"><div class="field"><label>Customer</label><div>${safe(ticket.customerName||'—')}</div></div><div class="field"><label>Phone</label><div>${safe(ticket.phone||'—')}</div></div><div class="field full"><label>Subject</label><div>${safe(ticket.subject||'—')}</div></div><div class="field full"><label>Customer problem</label><div style="white-space:pre-wrap">${safe(ticket.message||'—')}</div></div><div class="field full"><label>আপনার সমাধান / উত্তর</label><textarea name="adminReply" required style="min-height:110px">${reply}</textarea></div><div class="field full"><label>Status</label><select name="status"><option ${ticket.status==='Open'?'selected':''}>Open</option><option ${ticket.status==='In Progress'?'selected':''}>In Progress</option><option ${ticket.status==='Resolved'?'selected':''}>Resolved</option></select></div></div></div><div class="modal-foot"><a class="btn secondary" href="${waUrl}" target="_blank" rel="noopener" style="text-decoration:none">WhatsApp-এ উত্তর পাঠান</a><button type="button" class="btn secondary" id="modalCancel">বন্ধ</button><button class="btn primary" type="submit">উত্তর সংরক্ষণ</button></div></form></div></div>`;$('#modalClose').onclick=$('#modalCancel').onclick=()=>$('#modalRoot').innerHTML='';$('#supportReplyForm').onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.currentTarget);try{await updateDoc(doc(db,'supportTickets',ticket.id),{adminReply:String(fd.get('adminReply')||'').trim(),status:String(fd.get('status')||'Open'),repliedAt:serverTimestamp(),updatedAt:serverTimestamp()});toast('উত্তর সংরক্ষণ হয়েছে');$('#modalRoot').innerHTML='';renderPage()}catch(err){showError(err)}};}
async function deleteRecord(col,id){if(!confirm("Delete this record? This action cannot be undone."))return;try{await deleteDoc(doc(db,col,id));await logActivity("Delete record",col);toast("Record deleted");renderPage()}catch(e){showError(e)}}
async function logActivity(action,module){try{await addDoc(collection(db,"activityLogs"),{action,module,adminUid:auth.currentUser?.uid||"",createdAt:serverTimestamp()})}catch(e){console.warn("Activity log write failed",e)}}

function applyBrandLogo(url){
 const clean=String(url||"").trim();
 try{if(clean)localStorage.setItem("posondoAdminLogo",clean);else localStorage.removeItem("posondoAdminLogo");}catch(e){}
 ["#sideBrandMark","#loginBrandMark"].forEach(sel=>{
  const el=$(sel);
  if(!el)return;
  if(clean){
   el.classList.add("has-logo");
   el.innerHTML=`<img src="${safe(clean)}" alt="Dashboard Logo" onerror="this.parentElement.classList.remove('has-logo');this.parentElement.innerHTML='P<span>G</span>'">`;
  }else{
   el.classList.remove("has-logo");
   el.innerHTML='P<span>G</span>';
  }
 });
}
try{const cachedLogo=localStorage.getItem("posondoAdminLogo");if(cachedLogo)setTimeout(()=>applyBrandLogo(cachedLogo),0);}catch(e){}

function applyDashboardTheme(mode="dark",accent="#20c997"){
 const root=document.documentElement;
 const palettes={
  emerald:"#20c997",blue:"#438bff",purple:"#9b7bff",rose:"#f06b91",orange:"#f29a45",teal:"#22b8b0",red:"#ef6262",gold:"#d5a83e",indigo:"#6875ed",pink:"#e879c5",cyan:"#26b9dc",slate:"#8293a7"
 };
 const color=palettes[accent]||accent||palettes.emerald;
 root.dataset.theme=mode==="system"?(window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"):mode;
 root.style.setProperty("--green",color);
 root.style.setProperty("--green2",color);
 root.style.setProperty("--accent",color);
 root.style.setProperty("--accent-soft",color+"22");
 try{localStorage.setItem("posondoDashboardTheme",JSON.stringify({mode,accent}))}catch(e){}
}
function renderThemeSettings(saved={}){
 const mode=saved.mode||"dark",accent=saved.accent||"emerald";
 const colors=[ ["emerald","Emerald","#20c997"],["blue","Ocean Blue","#438bff"],["purple","Purple","#9b7bff"],["rose","Rose","#f06b91"],["orange","Orange","#f29a45"],["teal","Teal","#22b8b0"],["red","Ruby Red","#ef6262"],["gold","Gold","#d5a83e"],["indigo","Indigo","#6875ed"],["pink","Pink","#e879c5"],["cyan","Cyan","#26b9dc"],["slate","Slate","#8293a7"] ];
 const modes=[ ["dark","Dark","🌙"],["light","White / Light","☀"],["system","System Default","◐"] ];
 $("#pageContent").innerHTML=pageHead("Dashboard Themes","Choose an appearance and accent colour for your admin dashboard.")+`<div class="theme-settings"><div class="panel theme-panel"><div class="theme-section-title"><div><h3>Display mode</h3><p>Choose the dashboard background style.</p></div></div><div class="mode-grid">${modes.map(([v,n,ic])=>`<button class="mode-choice ${mode===v?"chosen":""}" data-mode="${v}"><span class="mode-icon">${ic}</span><b>${n}</b><small>${v==="dark"?"Dark surfaces":""}${v==="light"?"Bright clean surfaces":""}${v==="system"?"Follow your device":""}</small></button>`).join("")}</div><div class="theme-section-title color-title"><div><h3>Accent colour</h3><p>Pick the colour used for buttons, highlights and active menus.</p></div><span class="selected-color" id="selectedColorName">${colors.find(x=>x[0]===accent)?.[1]||"Custom"}</span></div><div class="palette-grid">${colors.map(([v,n,c])=>`<button class="palette-choice ${accent===v?"chosen":""}" data-accent="${v}" title="${n}"><span style="--swatch:${c}"></span><b>${n}</b></button>`).join("")}</div><div class="theme-preview"><div><small>LIVE PREVIEW</small><b>POSONDO GHOR</b><span>Buttons, sidebar highlights and dashboard accents will use your selected colour.</span></div><button class="btn primary" type="button">Preview button</button></div><div class="form-actions"><button class="btn secondary" id="resetTheme">Reset default</button><button class="btn primary" id="saveTheme">Save Theme</button></div></div></div>`;
 let currentMode=mode,currentAccent=accent;
 const refresh=()=>{applyDashboardTheme(currentMode,currentAccent);$$("[data-mode]").forEach(b=>b.classList.toggle("chosen",b.dataset.mode===currentMode));$$("[data-accent]").forEach(b=>b.classList.toggle("chosen",b.dataset.accent===currentAccent));const chosen=colors.find(x=>x[0]===currentAccent);$("#selectedColorName").textContent=chosen?.[1]||"Custom"};
 $$("[data-mode]").forEach(b=>b.onclick=()=>{currentMode=b.dataset.mode;refresh()});
 $$("[data-accent]").forEach(b=>b.onclick=()=>{currentAccent=b.dataset.accent;refresh()});
 $("#resetTheme").onclick=()=>{currentMode="dark";currentAccent="emerald";refresh();toast("Default theme selected")};
 $("#saveTheme").onclick=async()=>{try{await setDoc(doc(db,"settings","dashboardTheme"),{mode:currentMode,accent:currentAccent,updatedAt:serverTimestamp()},{merge:true});applyDashboardTheme(currentMode,currentAccent);toast("Dashboard theme saved")}catch(e){showError(e)}};
 refresh();
}
async function settingsPage(page){
 if(page==="website-themes"){
  let saved={};try{const snap=await getDoc(doc(db,"settings","dashboardTheme"));if(snap.exists())saved=snap.data()}catch(e){console.warn("Could not load saved dashboard theme",e)}
  if(!saved.mode&&!saved.accent){try{saved=JSON.parse(localStorage.getItem("posondoDashboardTheme")||"{}")||{}}catch(e){}}
  renderThemeSettings(saved);return;
 }
 const configs={
  website:{key:"slider",title:"Slider",desc:"Add up to six homepage slider image URLs and destination links.",fields:[...Array.from({length:6},(_,i)=>[`Slider ${i+1} image URL`,`slider${i+1}`]),["Slider destination URL","sliderLink"]]},
  "website-logo":{key:"logo",title:"Website Logo",desc:"Public site logo add, update or remove directly from here.",fields:[["Logo image URL","logoUrl"],["Logo alt text","altText"],["Logo click link URL","linkUrl"]]},
  "website-slider":{key:"slider",title:"Website Slider",desc:"Manage the six homepage slider images and links.",fields:[...Array.from({length:6},(_,i)=>[`Slider ${i+1} image URL`,`slider${i+1}`]),["Slider destination URL","sliderLink"]]},
  "website-banner":{key:"banner",title:"Website Banners",desc:"Set banner images and their click-through destinations.",fields:[["Desktop banner image URL","desktopImage"],["Mobile banner image URL","mobileImage"],["Banner link URL","linkUrl"],["Banner title","title"]]},
  "website-homepage":{key:"homepage",title:"Homepage Settings",desc:"Control homepage headings and featured sections.",fields:[["Homepage title","title"],["Subtitle / description","subtitle"],["Featured category IDs (comma separated)","featuredCategories"],["Products per section","productsPerSection","number"]]},
  "website-pages":{key:"pages",title:"Website Pages",desc:"Add page content and navigation links.",fields:[["Page title","title"],["Page URL / slug","slug"],["Page content","content","textarea"],["Menu label","menuLabel"]]},
  "website-tag":{key:"tag",title:"Website Tags",desc:"Manage store-wide SEO and product tags.",fields:[["Website title tag","title"],["Meta keywords","keywords"],["Meta description","description","textarea"]]},
  "website-themes":{key:"themes",title:"Website Theme",desc:"Set the public website theme colours and appearance.",fields:[["Primary colour","primaryColor"],["Secondary colour","secondaryColor"],["Accent colour","accentColor"],["Theme name","themeName"]]},
  "admin-settings":{key:"admin",title:"Admin Settings",desc:"Update administrator display details, dashboard logo (recommended: 256×256px or 512×512px square PNG/SVG/WebP, max 1MB) and dashboard preferences.",fields:[["Admin display name","displayName"],["Contact email","email","email"],["Contact phone","phone"],["Dashboard store label","storeLabel"],["Dashboard / Admin Logo URL (256×256px or 512×512px)","adminLogoUrl"]]},
  settings:{key:"store",title:"Store Settings",desc:"Manage store profile and delivery charges.",fields:[["Store name","name"],["Inside Dhaka delivery charge","dhakaDeliveryCharge","number"],["Outside Dhaka delivery charge","outsideDhakaDeliveryCharge","number"],["Contact phone","phone"],["Contact email","email","email"],["Store address","address"]]}
 };
 const c=configs[page]||configs.settings;
 const inputs=c.fields.map(([label,name,type])=>`<div class="field ${type==='textarea'?'full':''}"><label>${label}</label>${type==='textarea'?`<textarea id="cfg_${name}" rows="5"></textarea>`:`<input id="cfg_${name}" type="${type==='number'?'number':type==='email'?'email':'text'}" placeholder="${type==='number'?'0':'Enter '+label.toLowerCase()}">`}</div>`).join("");
 const extraMedia=(page==="website-logo"||page==="website-banner"||page==="admin-settings")?`<div class="brand-preview-box" id="mediaPreviewBox"><span class="muted">No image saved yet. Recommended size: ${page==="admin-settings"?"256×256px – 512×512px (Square PNG/SVG/WebP)":"High-res image"}</span></div>`:"";
 const removeBtn=(page==="website-logo"||page==="website-banner"||page==="admin-settings")?`<button class="btn danger" type="button" id="removeConfigMedia">🗑 Remove ${page==="website-logo"?"Logo":page==="admin-settings"?"Dashboard Logo":"Banner"}</button>`:"";
 $("#pageContent").innerHTML=pageHead(c.title,c.desc)+`<div class="panel"><div class="form-grid">${inputs}</div>${extraMedia}<div class="form-actions">${removeBtn}<button class="btn primary" id="saveConfig">Save ${c.title}</button></div></div>`;
 try{const snap=await getDoc(doc(db,"settings",c.key));if(snap.exists()){const d=snap.data();for(const [,name] of c.fields){const el=$("#cfg_"+name);if(el)el.value=d[name]??""}const pBox=$("#mediaPreviewBox");if(pBox){const imgUrl=d.adminLogoUrl||d.logoUrl||d.desktopImage||d.mobileImage||"";if(page==="admin-settings"&&d.adminLogoUrl)applyBrandLogo(d.adminLogoUrl);if(imgUrl)pBox.innerHTML=`<img src="${safe(imgUrl)}" alt="Preview"><span class="muted">${safe(imgUrl)}</span>`;}}}catch(e){showError(e)}
 $("#saveConfig").onclick=async()=>{const data={updatedAt:serverTimestamp()};for(const [,name,type] of c.fields){const el=$("#cfg_"+name);data[name]=type==="number"?Number(el.value||0):el.value.trim()}try{await setDoc(doc(db,"settings",c.key),data,{merge:true});const pBox=$("#mediaPreviewBox");if(pBox){const imgUrl=data.adminLogoUrl||data.logoUrl||data.desktopImage||data.mobileImage||"";if(page==="admin-settings")applyBrandLogo(data.adminLogoUrl||"");pBox.innerHTML=imgUrl?`<img src="${safe(imgUrl)}" alt="Preview"><span class="muted">${safe(imgUrl)}</span>`:`<span class="muted">No image saved yet.</span>`;}await logActivity("Update "+c.title,"settings");toast(c.title+" saved successfully")}catch(e){showError(e)}};
 if($("#removeConfigMedia")){$("#removeConfigMedia").onclick=async()=>{if(!confirm(`Remove ${c.title} image from public site?`))return;const clearData={updatedAt:serverTimestamp()};if(page==="website-logo"){clearData.logoUrl="";}if(page==="website-banner"){clearData.desktopImage="";clearData.mobileImage="";clearData.linkUrl="";clearData.title="";}if(page==="admin-settings"){clearData.adminLogoUrl="";applyBrandLogo("");}try{await setDoc(doc(db,"settings",c.key),clearData,{merge:true});for(const [,name] of c.fields){if(name in clearData){const el=$("#cfg_"+name);if(el)el.value="";}}const pBox=$("#mediaPreviewBox");if(pBox)pBox.innerHTML=`<span class="muted">Removed. Public site will not show this image.</span>`;await logActivity("Remove "+c.title,"settings");toast(c.title+" removed successfully")}catch(e){showError(e)}};}
}
function reportDate(v){if(!v)return null;const d=v?.toDate?v.toDate():new Date(v);return Number.isNaN(d.getTime())?null:d;}
function reportAmount(o){return Number(o.total??o.totalAmount??o.grandTotal??o.amount??0)||0;}
function reportStatus(o){return String(o.status||"Pending").trim().toLowerCase();}
function csvDownload(filename,rows){const csv=rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");const blob=new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8;"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);}
async function reportPage(kind){
 const names=kind==="products-report"?["products"]:kind==="finance-report"?["orders","expenses","payments"]:kind==="orders-report"?["orders"]:["orders"];
 const loaded=await Promise.all(names.map(n=>getRows(n,1000).catch(e=>{console.warn("Report collection unavailable:",n,e);return []})));const data=Object.fromEntries(names.map((n,i)=>[n,loaded[i]]));
 const title={"sales-report":"Sales Report","products-report":"Products Report","orders-report":"Orders Report","finance-report":"Finance Report"}[kind];
 const desc={"sales-report":"Completed sales and order revenue for your selected date range.","products-report":"Product stock, pricing and estimated inventory value.","orders-report":"Order list and status summary for your selected date range.","finance-report":"Completed sales, recorded expenses and estimated net balance."}[kind];
 const today=new Date(),start=new Date(today.getFullYear(),today.getMonth(),1);const iso=d=>{const x=new Date(d.getTime()-d.getTimezoneOffset()*60000);return x.toISOString().slice(0,10)};
 const from=iso(start),to=iso(today);
 const filterRows=arr=>arr.filter(x=>{const d=reportDate(x.createdAt||x.date||x.orderDate);if(!d)return true;const day=iso(d);return day>=($('#reportFrom')?.value||from)&&day<=($('#reportTo')?.value||to)});
 const isComplete=o=>["complete","completed","delivered"].includes(reportStatus(o));
 const money=o=>reportAmount(o);
 function draw(){const fromV=$('#reportFrom').value,toV=$('#reportTo').value;let orders=filterRows(data.orders||[]),products=data.products||[],expenses=filterRows(data.expenses||[]),payments=filterRows(data.payments||[]);const completed=orders.filter(isComplete),sales=completed.reduce((s,o)=>s+money(o),0),expenseTotal=expenses.reduce((s,e)=>s+Number(e.amount||0),0);let body="",headers=[],csv=[];
  if(kind==="sales-report"){headers=["Order ID","Customer","Phone","Amount","Status","Date"];body=completed.map(o=>`<tr><td>${safe(o.orderId||o.id)}</td><td>${safe(o.customerName||o.name||o.customer?.name||"—")}</td><td>${safe(o.phone||o.customerPhone||o.customer?.phone||"—")}</td><td>${currency(money(o))}</td><td>${statusBadge(o.status)}</td><td>${dateText(o.createdAt||o.date||o.orderDate)}</td></tr>`).join("");csv=[headers,...completed.map(o=>[o.orderId||o.id,o.customerName||o.name||o.customer?.name||"",o.phone||o.customerPhone||o.customer?.phone||"",money(o),o.status,dateText(o.createdAt||o.date||o.orderDate)])];
  }else if(kind==="orders-report"){headers=["Order ID","Customer","Phone","Amount","Status","Date"];body=orders.map(o=>`<tr><td>${safe(o.orderId||o.id)}</td><td>${safe(o.customerName||o.name||o.customer?.name||"—")}</td><td>${safe(o.phone||o.customerPhone||o.customer?.phone||"—")}</td><td>${currency(money(o))}</td><td>${statusBadge(o.status)}</td><td>${dateText(o.createdAt||o.date||o.orderDate)}</td></tr>`).join("");csv=[headers,...orders.map(o=>[o.orderId||o.id,o.customerName||o.name||o.customer?.name||"",o.phone||o.customerPhone||o.customer?.phone||"",money(o),o.status,dateText(o.createdAt||o.date||o.orderDate)])];
  }else if(kind==="products-report"){headers=["Product","SKU","Stock","Purchase Price","Sale Price","Stock Value","Status"];body=products.map(p=>{const stock=Number(p.stock??p.quantity??0),cost=Number(p.purchasePrice||0);return `<tr><td>${safe(p.name||"Untitled")}</td><td>${safe(p.sku||"—")}</td><td>${stock}</td><td>${currency(cost)}</td><td>${currency(p.salePrice||p.price)}</td><td>${currency(stock*cost)}</td><td>${statusBadge(p.status||"Active")}</td></tr>`}).join("");csv=[headers,...products.map(p=>[p.name,p.sku,p.stock??p.quantity??0,p.purchasePrice||0,p.salePrice||p.price||0,(Number(p.stock??p.quantity??0)*Number(p.purchasePrice||0)),p.status])];
  }else{headers=["Type","Description","Amount","Date"];body=[...completed.map(o=>`<tr><td>Sales</td><td>${safe(o.orderId||o.id)}</td><td>${currency(money(o))}</td><td>${dateText(o.createdAt||o.date||o.orderDate)}</td></tr>`),...expenses.map(e=>`<tr><td>Expense</td><td>${safe(e.title||e.name||e.category||"Expense")}</td><td>${currency(e.amount)}</td><td>${dateText(e.date||e.createdAt)}</td></tr>`),...payments.map(p=>`<tr><td>Payment</td><td>${safe(p.transactionId||p.customerName||p.id)}</td><td>${currency(p.amount)}</td><td>${dateText(p.createdAt||p.date)}</td></tr>`)].join("");csv=[headers,...completed.map(o=>["Sales",o.orderId||o.id,money(o),dateText(o.createdAt||o.date)]),...expenses.map(e=>["Expense",e.title||e.name||e.category,e.amount,dateText(e.date||e.createdAt)]),...payments.map(p=>["Payment",p.transactionId||p.customerName||p.id,p.amount,dateText(p.createdAt||p.date)])];}
  const cards=kind==="products-report"?`${stat("Total products",products.length,"▤")}${stat("Total stock",products.reduce((s,p)=>s+Number(p.stock??p.quantity??0),0),"▣")}${stat("Estimated stock cost",currency(products.reduce((s,p)=>s+Number(p.stock??p.quantity??0)*Number(p.purchasePrice||0),0)),"৳")}`:kind==="finance-report"?`${stat("Completed sales",currency(sales),"৳")}${stat("Expenses",currency(expenseTotal),"↗")}${stat("Net balance",currency(sales-expenseTotal),"＝")}`:`${stat(kind==="sales-report"?"Completed sales":"Total orders",kind==="sales-report"?currency(sales):orders.length,"▣")}${stat("Completed orders",completed.length,"✓")}${stat("Pending orders",orders.filter(o=>reportStatus(o)==="pending").length,"◷")}`;
  $('#reportSummary').innerHTML=cards;$('#reportTable').innerHTML=tableCard(title,headers,body,false);$('#reportExport').onclick=()=>csvDownload(`${kind}-${fromV}-to-${toV}.csv`,csv);$('#reportMeta').textContent=`Date range: ${fromV} to ${toV} · Generated ${new Date().toLocaleString()}`;
 }
 $('#pageContent').innerHTML=pageHead(title,desc)+`<div class="panel" style="margin-bottom:16px"><div class="form-grid"><div class="field"><label>From date</label><input id="reportFrom" type="date" value="${from}"></div><div class="field"><label>To date</label><input id="reportTo" type="date" value="${to}"></div></div><div class="form-actions"><button class="btn primary" id="runReport">Generate report</button><button class="btn secondary" id="reportExport">Download CSV</button></div><p class="stat-note" id="reportMeta"></p></div><div class="stats-grid" id="reportSummary"></div><div id="reportTable"></div>`;
 $('#runReport').onclick=()=>{if($('#reportFrom').value&&$('#reportTo').value&&$('#reportFrom').value>$('#reportTo').value){toast("From date must be before To date");return}draw()};draw();
}

async function renderPage(){try{if(["sales-report","products-report","orders-report","finance-report"].includes(state.route)){await reportPage(state.route);return;}if(state.route==="add-product"){await openRecordModal("products",null,true);return;}if(["admin-settings","website-logo","website-slider","website-banner","website-homepage","website-pages","website-tag","website-themes","settings"].includes(state.route||state.page)){await settingsPage(state.route||state.page);return;}if(state.page==="dashboard")await dashboard();else await listPage(state.page);applyRouteFilter();}catch(e){showError(e)}}
function applyRouteFilter(){const r=state.routeInfo||{};if(!r)return;$$('#pageContent tbody tr').forEach(row=>{let show=true;const status=row.querySelector('[data-status]')?.value||row.innerText;if(r.status)show=status.toLowerCase().includes(r.status.toLowerCase());if(r.stockOut){const n=Number((row.cells?.[3]?.innerText||'').replace(/[^0-9.-]/g,''));show=n===0||/out of stock/i.test(row.innerText);}if(r.lowStock){const colIdx=state.page==='inventory'?2:3;const n=Number((row.cells?.[colIdx]?.innerText||'999').replace(/[^0-9.-]/g,''));show=n<=5;}if(r.categoryType){const parent=(row.cells?.[1]?.innerText||'').trim();show=r.categoryType==='main'?/main category/i.test(parent):!/main category|^—$/i.test(parent);}if(r.segment==='new'){const ordersCount=Number((row.cells?.[3]?.innerText||'0').replace(/[^0-9.-]/g,''));show=ordersCount<=1;}if(r.segment==='regular'){const ordersCount=Number((row.cells?.[3]?.innerText||'0').replace(/[^0-9.-]/g,''));show=ordersCount>=2;}row.style.display=show?'':'none'});const filter=$('#orderStatusFilter');if(filter&&r.status)filter.value=r.status;}
$("#loginForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const errorBox=$("#loginError");
 const submit=e.currentTarget.querySelector('button[type="submit"]');
 errorBox.textContent="Connecting to Firebase…";
 submit.disabled=true; submit.textContent="Signing in…";
 try {
   await signInWithEmailAndPassword(auth,$("#loginEmail").value.trim(),$("#loginPassword").value);
 } catch(err) {
   console.error("Firebase sign-in failed:",err);
   const messages={
     "auth/invalid-credential":"Email or password is incorrect. Check the Firebase Authentication user.",
     "auth/user-not-found":"This email is not registered in Firebase Authentication.",
     "auth/wrong-password":"Incorrect password.",
     "auth/operation-not-allowed":"Email/Password sign-in is not enabled in Firebase Authentication.",
     "auth/unauthorized-domain":"This GitHub Pages domain is not in Firebase Authentication → Settings → Authorized domains.",
     "auth/network-request-failed":"Network request failed. Check internet access, Firebase project status and browser extensions.",
     "auth/too-many-requests":"Too many attempts. Wait a while and try again.",
     "auth/invalid-api-key":"Firebase API key is invalid. Recheck js/firebase-config.js."
   };
   errorBox.textContent=messages[err.code]||`${err.code||"Firebase error"}: ${err.message||"Unknown error"}`;
 } finally {
   submit.disabled=false; submit.innerHTML='Sign in <span>→</span>';
 }
});
$("#logoutBtn").onclick=()=>signOut(auth);
$("#refreshBtn").onclick=()=>renderPage();
$("#menuToggle").onclick=()=>$("#sidebar").classList.add("open");
$("#closeSidebar").onclick=()=>$("#sidebar").classList.remove("open");
$("#navMenu").addEventListener("click",e=>{const parent=e.target.closest('[data-menu]');if(parent){const group=parent.closest(".nav-group");const opening=!group.classList.contains("expanded");$$("#navMenu .nav-group").forEach(g=>g.classList.remove("expanded"));if(opening)group.classList.add("expanded");return}const b=e.target.closest('[data-page]');if(b)setPage(b.dataset.page)});
$("#todayLabel").textContent=new Date().toLocaleDateString("en-GB",{weekday:"short",day:"2-digit",month:"short",year:"numeric"});
$("#year").textContent=new Date().getFullYear();
onAuthStateChanged(auth,async user=>{state.user=user;if(user){if(!ADMIN_UIDS.includes(user.uid)){await signOut(auth);$("#loginError").textContent="This account is not authorised as an administrator.";return}$("#loginView").classList.add("hidden");$("#appView").classList.remove("hidden");$("#userName").textContent=user.email||"Administrator";$("#userAvatar").textContent=(user.email||"A")[0].toUpperCase();getDoc(doc(db,"settings","admin")).then(s=>{if(s.exists()&&s.data().adminLogoUrl)applyBrandLogo(s.data().adminLogoUrl)}).catch(()=>{});setPage("dashboard")}else{$("#appView").classList.add("hidden");$("#loginView").classList.remove("hidden")}});
