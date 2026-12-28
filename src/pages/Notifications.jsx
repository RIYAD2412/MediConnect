import { useEffect, useState } from 'react'
import { Bell } from 'lucide-react'
import api from '../lib/demoApi'

export default function Notifications() {
  const [items,setItems]=useState([])
  const load=()=>api.get('/notifications').then(({data})=>setItems(data.notifications)).catch(()=>{})
  useEffect(()=>{ load() },[])
  const readAll=()=>api.post('/notifications/read-all').then(load)
  return <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6"><div className="flex items-center justify-between"><div><p className="text-sm font-bold text-teal-600">Updates</p><h1 className="mt-1 text-3xl font-bold">Notifications</h1></div><button onClick={readAll} className="text-sm font-bold text-teal-700">Mark all read</button></div><div className="mt-7 overflow-hidden rounded-2xl border border-slate-200 bg-white">{items.map(n=><button key={n.id} onClick={()=>api.post(`/notifications/${n.id}/read`).then(load)} className="flex w-full gap-4 border-b border-slate-100 p-5 text-left last:border-0"><span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${n.isRead?'bg-slate-200':'bg-teal-500'}`}/><div><p className="font-bold">{n.title}</p><p className="mt-1 text-sm text-slate-600">{n.message}</p><p className="mt-2 text-xs text-slate-400">{new Date(n.createdAt).toLocaleString('en-GB',{timeZone:'Asia/Dhaka'})}</p></div></button>)}{!items.length&&<div className="p-12 text-center text-slate-500"><Bell className="mx-auto text-slate-300"/><p className="mt-3">You have no notifications.</p></div>}</div></div>
}
