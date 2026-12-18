import {router,useFocusEffect} from 'expo-router';
import {useCallback,useState} from 'react';
import {Alert,Linking,Pressable,Text} from 'react-native';
import {Button,Card,Header} from '@/src/components/UI';
import {Screen} from '@/src/components/Screen';
import {getStaffProfile,signedUrl} from '@/src/services/admin';
import {supabase} from '@/src/lib/supabase';
import {Theme} from '@/src/theme';
type Transfer={id:string;order_id:string;amount:number;metadata:{bank?:string;proof_path?:string};ci_orders:{order_number:string;status:string}|null};
const hint={color:Theme.colors.muted,fontSize:13,marginTop:6};
function message(e:unknown){return e instanceof Error?e.message:typeof e==='object'&&e&&'message'in e?String(e.message):'Coba lagi.';}
export default function CirengTransfer(){const [rows,setRows]=useState<Transfer[]>([]),[allowed,setAllowed]=useState(false),[busy,setBusy]=useState(false);
const load=useCallback(async()=>{const staff=await getStaffProfile();if(!staff?.active||staff.role!=='owner_admin'){setAllowed(false);router.replace('/dashboard');return;}setAllowed(true);const {data,error}=await supabase.from('ci_payments').select('id,order_id,amount,metadata,ci_orders!inner(order_number,status)').eq('method','transfer').eq('status','pending').eq('ci_orders.status','pending').order('created_at');if(error)throw error;setRows((data??[]).map(row=>({...row,ci_orders:Array.isArray(row.ci_orders)?row.ci_orders[0]??null:row.ci_orders})));},[]);
useFocusEffect(useCallback(()=>{load().catch(e=>Alert.alert('Gagal memuat',message(e)));},[load]));
async function proof(row:Transfer){try{const url=await signedUrl('ci-transfer-proofs',row.metadata?.proof_path);if(!url)throw Error('Bukti tidak dapat dibuka.');await Linking.openURL(url);}catch(e){Alert.alert('Gagal membuka bukti',message(e));}}
function verify(row:Transfer,approve:boolean){Alert.alert(approve?'Verifikasi pembayaran':'Tolak dan batalkan',approve?'Pastikan dana benar-benar masuk ke rekening dengan nominal yang sesuai.':'Pastikan dana belum diterima. Pesanan dibatalkan dan stok/poin dikembalikan.',[{text:'Batal',style:'cancel'},{text:approve?'Konfirmasi lunas':'Tolak',style:approve?'default':'destructive',onPress:async()=>{if(busy)return;setBusy(true);try{const {error}=await supabase.rpc('ci_owner_verify_transfer',{p_order_id:row.order_id,p_approve:approve});if(error)throw error;await load();}catch(e){Alert.alert('Gagal',message(e));}finally{setBusy(false);}}}]);}
return <Screen><Pressable onPress={()=>router.back()}><Text style={{color:Theme.colors.accent,fontWeight:'800'}}>‹ Dashboard</Text></Pressable><Header title="Transfer Cireng Indi"/>{!allowed?<Text style={hint}>Memeriksa akses Owner…</Text>:<><Button title="MUAT ULANG" onPress={()=>load().catch(e=>Alert.alert('Gagal',message(e)))} disabled={busy}/>{rows.length===0?<Text style={hint}>Tidak ada transfer yang menunggu verifikasi.</Text>:rows.map(row=><Card key={row.id}><Text style={{color:Theme.colors.text,fontSize:18,fontWeight:'900'}}>{row.ci_orders?.order_number??row.order_id}</Text><Text style={hint}>{row.metadata?.bank?.toUpperCase()} · Menunggu verifikasi</Text><Text style={{color:Theme.colors.text,fontSize:20,fontWeight:'800',marginTop:8}}>Rp{Number(row.amount).toLocaleString('id-ID')}</Text><Button title="LIHAT BUKTI TRANSFER" onPress={()=>proof(row)} disabled={busy}/><Button title="VERIFIKASI LUNAS" onPress={()=>verify(row,true)} disabled={busy}/><Button title="TOLAK & BATALKAN" danger onPress={()=>verify(row,false)} disabled={busy}/></Card>)}</>}</Screen>;
}
