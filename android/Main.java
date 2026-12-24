package io.github.katfacey.inlay;

import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.view.*;
import android.webkit.*;
import android.util.Base64;
import java.io.*;
import java.util.*;

public class Main extends Activity {
    static { System.loadLibrary("inlay"); }
    private static native byte[] editor();
    private static final String HOME="https://inlay.invalid/";
    private WebView web;
    private android.webkit.WebChromeClient.CustomViewCallback fullCallback;
    private ValueCallback<Uri[]> picker;
    private final Files files=new Files();

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web=new WebView(this);
        android.widget.FrameLayout frame=new android.widget.FrameLayout(this);
        frame.addView(web);
        setContentView(frame);
        frame.setOnApplyWindowInsetsListener((view,insets)->{
            view.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),
                            insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        WebSettings prefs=web.getSettings();
        prefs.setJavaScriptEnabled(true);
        prefs.setAllowFileAccess(false);
        prefs.setAllowContentAccess(false);
        prefs.setDomStorageEnabled(true);
        web.addJavascriptInterface(files,"InlayAndroid");
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
                return !HOME.equals(r.getUrl().toString());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                if(!HOME.equals(r.getUrl().toString()) || !r.isForMainFrame())
                    return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
                Map<String,String> headers=new HashMap<>();
                headers.put("Content-Security-Policy","default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; script-src 'unsafe-inline' blob:; worker-src blob:");
                return new WebResourceResponse("text/html","UTF-8",200,"OK",headers,new ByteArrayInputStream(editor()));
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onShowCustomView(View view,CustomViewCallback callback){
                fullCallback=callback;
                web.setVisibility(View.GONE);frame.addView(view);
            }
            @Override public void onHideCustomView(){
                if(fullCallback!=null){
                    frame.removeViewAt(frame.getChildCount()-1);
                    web.setVisibility(View.VISIBLE);
                    CustomViewCallback saved=fullCallback;fullCallback=null;saved.onCustomViewHidden();
                }
            }
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(picker!=null)picker.onReceiveValue(null);
                picker=cb;
                startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"),42);
                return true;
            }
        });
        web.loadUrl(HOME);
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==42 && picker!=null){
            Uri uri=result==RESULT_OK && data!=null?data.getData():null;
            picker.onReceiveValue(uri!=null && "content".equals(uri.getScheme())?new Uri[]{uri}:null);
            picker=null;
        }
    }
    @Override protected void onDestroy(){
        web.destroy();files.abort();super.onDestroy();
    }
    final class Files {
        private OutputStream out;
        private Uri uri;
        synchronized void abort(){
            try{if(out!=null)out.close();}catch(Exception ignored){}
            if(uri!=null)getContentResolver().delete(uri,null,null);
            out=null;uri=null;
        }
        void reply(int id,boolean ok,String message){
            web.post(()->web.evaluateJavascript("window.inlayFeedback("+id+","+ok+",'"+message+"')",null));
        }
        @JavascriptInterface public synchronized void send(String msg){
            String[] args=msg.split(" ",3);
            if(args.length<2 || !args[0].matches("[0-9]{1,9}"))return;
            int id=Integer.parseInt(args[0]);
            String value=args.length>2?args[2]:"";
            try {
                switch(args[1]){
                case "link":
                    if(value.startsWith("https://so-much-stuff.com/pdp8/")||value.equals("https://www.wired.com/gallery/vintage-circuit-boards-art/"))
                        startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(value)));
                    return;
                case "start":
                    if(!value.matches("[A-Za-z0-9][A-Za-z0-9_.-]{0,145}\\.(json|png|svg|zip)"))throw new IOException();
                    abort();
                    ContentValues v=new ContentValues();
                    v.put(MediaStore.MediaColumns.DISPLAY_NAME,value);
                    String type=value.endsWith(".png")?"image/png":value.endsWith(".svg")?"image/svg+xml":value.endsWith(".json")?"application/json":"application/zip";
                    v.put(MediaStore.MediaColumns.MIME_TYPE,type);
                    v.put(MediaStore.MediaColumns.RELATIVE_PATH,"Download/INLAY");
                    v.put(MediaStore.MediaColumns.IS_PENDING,1);
                    uri=getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI,v);
                    out=getContentResolver().openOutputStream(uri);
                    break;
                case "chunk":
                    if(value.length()>262144)throw new IOException();
                    out.write(Base64.decode(value,Base64.NO_WRAP));
                    break;
                case "finish":
                    out.close();out=null;
                    ContentValues done=new ContentValues();
                    done.put(MediaStore.MediaColumns.IS_PENDING,0);
                    getContentResolver().update(uri,done,null,null);uri=null;
                    reply(id,true,"Saved to Downloads/INLAY");return;
                default:return;
                }
                reply(id,true,"");
            }catch(Exception ex){abort();reply(id,false,"Could not save to Downloads/INLAY");}
        }
    }
}
