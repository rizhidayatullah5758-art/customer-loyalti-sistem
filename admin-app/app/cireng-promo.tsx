import * as ImagePicker from 'expo-image-picker';
import {router,useFocusEffect} from 'expo-router';
import {useCallback,useState} from 'react';
import {Alert,Image,Pressable,Text,TextInput,View} from 'react-native';
import {Button,Card,Header} from '@/src/components/UI';
import {Screen} from '@/src/components/Screen';
import {getStaffProfile,listCirengPromos,saveCirengPromo,uploadCirengPromo,type CirengPromo} from '@/src/services/admin';
import {Theme} from '@/src/theme';

const field={backgroundColor:Theme.colors.surfaceElevated,color:Theme.colors.text,borderRadius:12,padding:12,marginTop:8};
const hint={color:Theme.colors.muted,fontSize:13,marginTop:6};
function parseWita(value:string){const v=value.trim();if(!v)return null;if(!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(v))throw new Error('Format jadwal: YYYY-MM-DD HH:mm (WITA).');const d=new Date(v.replace(' ','T')+':00+08:00');if(!Number.isFinite(d.getTime())||new Date(d.getTime()+8*3600000).toISOString().slice(0,16).replace('T',' ')!==v)throw new Error('Tanggal atau jam tidak valid.');return d.toISOString();}
function wita(value:string|null){return value?new Date(Date.parse(value)+8*3600000).toISOString().slice(0,16).replace('T',' '):'';}
function message(e:unknown){return e instanceof Error?e.message:typeof e==='object'&&e&&'message'in e?String(e.message):'Coba lagi.';}
export default function CirengPromoScreen(){
 const [rows,setRows]=useState<CirengPromo[]>([]),[allowed,setAllowed]=useState(false),[busy,setBusy]=useState(false);
 const [id,setId]=useState<string|undefined>(),[title,setTitle]=useState(''),[path,setPath]=useState(''),[preview,setPreview]=useState<string|null>(null),[sort,setSort]=useState('0'),[starts,setStarts]=useState(''),[ends,setEnds]=useState(''),[active,setActive]=useState(true),[openOrder,setOpenOrder]=useState(true),[photo,setPhoto]=useState<{base64:string;mimeType?:string|null}|null>(null);
 const load=useCallback(async()=>{const staff=await getStaffProfile();if(!staff?.active||staff.role!=='owner_admin'){setAllowed(false);router.replace('/dashboard');return;}setAllowed(true);setRows(await listCirengPromos());},[]);
 useFocusEffect(useCallback(()=>{load().catch(e=>Alert.alert('Gagal memuat',message(e)));},[load]));
 function reset(){setId(undefined);setTitle('');setPath('');setPreview(null);setPhoto(null);setSort('0');setStarts('');setEnds('');setActive(true);setOpenOrder(true);}
 function edit(row:CirengPromo){setId(row.id);setTitle(row.title);setPath(row.image_path);setPreview(row.url??null);setPhoto(null);setSort(String(row.sort_order));setStarts(wita(row.starts_at));setEnds(wita(row.ends_at));setActive(row.active);setOpenOrder(row.action_type==='route'&&row.action_value==='catalog');}
 async function choose(){try{const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],quality:.8,base64:true,allowsEditing:false});if(result.canceled)return;const a=result.assets[0];if(!a.base64)throw new Error('Foto tidak dapat dibaca.');if(!Number.isFinite(a.width)||!Number.isFinite(a.height)||a.width<=a.height||a.height<=0)throw new Error('Pilih foto landscape (horizontal), disarankan 1280 × 720 px. Foto tidak akan dipotong.');setPhoto({base64:a.base64,mimeType:a.mimeType});setPreview(a.uri);}catch(e){Alert.alert('Foto gagal',message(e));}}
 async function publish(){if(busy)return;setBusy(true);try{const start=parseWita(starts),end=parseWita(ends),order=Number(sort);if(!title.trim()||(!photo&&!path))throw new Error('Judul dan foto wajib diisi.');if(!sort.trim()||!Number.isSafeInteger(order)||order<0||order>10000)throw new Error('Urutan harus 0–10000.');if(start&&end&&Date.parse(end)<=Date.parse(start))throw new Error('Akhir promo harus setelah mulai.');const image=photo?await uploadCirengPromo(photo):path;await saveCirengPromo({id,title,image_path:image,sort_order:order,starts_at:start,ends_at:end,active,action_type:openOrder?'route':'none',action_value:openOrder?'catalog':null});reset();await load();Alert.alert('Tersimpan',active?'Promo akan tampil sesuai jadwal di Beranda Member.':'Promo disimpan dalam keadaan nonaktif.');}catch(e){Alert.alert('Gagal menyimpan',message(e));}finally{setBusy(false);}}
 async function toggle(row:CirengPromo){if(busy)return;setBusy(true);try{await saveCirengPromo({...row,active:!row.active});await load();}catch(e){Alert.alert('Gagal',message(e));}finally{setBusy(false);}}
 if(!allowed)return <Screen><Header title="Promo Cireng Indi"/><Text style={hint}>Memeriksa akses Owner…</Text></Screen>;
 return <Screen><Pressable onPress={()=>router.back()}><Text style={{color:Theme.colors.accent,fontWeight:'800'}}>‹ Dashboard</Text></Pressable><Header title="Promo Cireng Indi"/><Text style={hint}>Banner website Member • cirengindi.com</Text><Card>
 <Text style={{color:Theme.colors.text,fontWeight:'900',fontSize:18}}>{id?'Edit promo':'Buat promo baru'}</Text>
 <TextInput value={title} onChangeText={setTitle} placeholder="Judul promo" placeholderTextColor={Theme.colors.muted} style={field} maxLength={120} editable={!busy}/>
 <Text style={hint}>Wajib foto landscape. Disarankan 16:9 (1280 × 720). Foto ditampilkan utuh tanpa crop. JPG/PNG/WebP, maks. 5 MB.</Text>
 <Button title={preview?'GANTI FOTO':'PILIH FOTO'} onPress={choose} disabled={busy}/>{preview?<Image source={{uri:preview}} resizeMode="contain" style={{width:'100%',aspectRatio:16/9,borderRadius:12,marginTop:10}}/>:null}
 <Text style={hint}>Mulai (WITA, kosong = sekarang)</Text><TextInput value={starts} onChangeText={setStarts} placeholder="YYYY-MM-DD HH:mm" placeholderTextColor={Theme.colors.muted} style={field} editable={!busy}/>
 <Text style={hint}>Berakhir (WITA, kosong = tanpa batas)</Text><TextInput value={ends} onChangeText={setEnds} placeholder="YYYY-MM-DD HH:mm" placeholderTextColor={Theme.colors.muted} style={field} editable={!busy}/>
 <Text style={hint}>Urutan (angka kecil tampil lebih dahulu)</Text><TextInput value={sort} onChangeText={setSort} keyboardType="number-pad" placeholder="0" placeholderTextColor={Theme.colors.muted} style={field} editable={!busy}/>
 <View style={{gap:6,marginTop:8}}><Button title={active?'STATUS: AKTIF':'STATUS: NONAKTIF'} onPress={()=>setActive(v=>!v)} disabled={busy}/><Button title={openOrder?'KLIK FOTO: BUKA ORDER':'KLIK FOTO: TIDAK ADA AKSI'} onPress={()=>setOpenOrder(v=>!v)} disabled={busy}/></View>
 <Button title={busy?'MENYIMPAN…':id?'SIMPAN PERUBAHAN':'PUBLISH PROMO'} onPress={publish} disabled={busy||!title.trim()||(!photo&&!path)}/>{id?<Button title="BATAL EDIT" onPress={reset} disabled={busy}/>:null}</Card>
 <Text style={{color:Theme.colors.text,fontSize:20,fontWeight:'900',marginVertical:10}}>Daftar promo</Text>
 {rows.length===0?<Text style={hint}>Belum ada promo yang dibuat.</Text>:rows.map(row=>{const now=Date.now(),state=!row.active?'Nonaktif':row.ends_at&&Date.parse(row.ends_at)<=now?'Berakhir':row.starts_at&&Date.parse(row.starts_at)>now?'Terjadwal':'Sedang tayang';return <Card key={row.id}>{row.url?<Image source={{uri:row.url}} resizeMode="contain" style={{width:'100%',aspectRatio:16/9,borderRadius:10}}/>:null}<Text style={{color:Theme.colors.text,fontWeight:'900',marginTop:8}}>{row.title}</Text><Text style={hint}>{state} · Urutan {row.sort_order}</Text><Text style={hint}>{wita(row.starts_at)||'Sekarang'} — {wita(row.ends_at)||'Tanpa batas'} WITA</Text><Button title="EDIT PROMO" onPress={()=>edit(row)} disabled={busy}/><Button title={row.active?'NONAKTIFKAN':'AKTIFKAN'} onPress={()=>toggle(row)} disabled={busy}/></Card>;})}</Screen>;
}
