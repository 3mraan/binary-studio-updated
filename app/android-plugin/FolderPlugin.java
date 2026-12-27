package io.github.raqam.studio;
import android.content.*;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import java.io.*;

@CapacitorPlugin(name="Folder")
public class FolderPlugin extends Plugin {
  private static final int RW=Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION;

  @PluginMethod public void pick(PluginCall call){
    startActivityForResult(call,new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).addFlags(RW|Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION),"picked");
  }
  @ActivityCallback private void picked(PluginCall call,ActivityResult r){
    if(call==null)return;
    if(r.getData()==null){call.reject("اتلغى اختيار المجلد");return;}
    try{
      Uri tree=r.getData().getData();
      getContext().getContentResolver().takePersistableUriPermission(tree,RW);
      Uri doc=DocumentsContract.buildDocumentUriUsingTree(tree,DocumentsContract.getTreeDocumentId(tree));
      String name="مجلد";
      try(Cursor c=getContext().getContentResolver().query(doc,new String[]{Document.COLUMN_DISPLAY_NAME},null,null,null)){if(c!=null&&c.moveToFirst())name=c.getString(0);}
      call.resolve(new JSObject().put("uri",doc.toString()).put("name",name));
    }catch(Exception e){call.reject(e.getMessage());}
  }
  @PluginMethod public void run(PluginCall call){
    ContentResolver cr=getContext().getContentResolver();
    try{
      Uri u=Uri.parse(call.getString("uri"));
      JSObject out=new JSObject();
      switch(call.getString("op")){
        case "list":{
          JSArray a=new JSArray();
          Uri kids=DocumentsContract.buildChildDocumentsUriUsingTree(u,DocumentsContract.getDocumentId(u));
          try(Cursor c=cr.query(kids,new String[]{Document.COLUMN_DOCUMENT_ID,Document.COLUMN_DISPLAY_NAME,Document.COLUMN_MIME_TYPE},null,null,null)){
            while(c.moveToNext())a.put(new JSObject().put("uri",DocumentsContract.buildDocumentUriUsingTree(u,c.getString(0)).toString()).put("name",c.getString(1)).put("dir",Document.MIME_TYPE_DIR.equals(c.getString(2))));
          }
          out.put("items",a);break;}
        case "read":{
          try(InputStream in=cr.openInputStream(u)){
            ByteArrayOutputStream b=new ByteArrayOutputStream();byte[] buf=new byte[8192];int n;
            while((n=in.read(buf))>0){b.write(buf,0,n);if(b.size()>2000000)throw new IOException("الملف أكبر من 2MB");}
            out.put("text",b.toString("UTF-8"));
          }break;}
        case "write":{try(OutputStream o=cr.openOutputStream(u,"wt")){o.write(call.getString("text").getBytes("UTF-8"));}break;}
        case "create":{
          if(DocumentsContract.createDocument(cr,u,call.getBoolean("dir")?Document.MIME_TYPE_DIR:"application/octet-stream",call.getString("name"))==null)throw new IOException("تعذر الإنشاء");break;}
        case "rename":{if(DocumentsContract.renameDocument(cr,u,call.getString("name"))==null)throw new IOException("تعذرت إعادة التسمية");break;}
        case "remove":{if(!DocumentsContract.deleteDocument(cr,u))throw new IOException("تعذر الحذف");break;}
        case "move":{if(DocumentsContract.moveDocument(cr,u,Uri.parse(call.getString("from")),Uri.parse(call.getString("to")))==null)throw new IOException("تعذر النقل");break;}
      }
      call.resolve(out);
    }catch(Exception e){call.reject("Android رفض العملية: "+e.getMessage());}
  }
}
