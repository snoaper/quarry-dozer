package play.quarry.dozer;
import android.app.Activity;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.hardware.*;
import android.media.AudioManager;
import android.graphics.Color;

public final class QuarryActivity extends Activity implements SensorEventListener {
 private WebView web;
 private SensorManager manager;
 private Sensor gravity;
 private volatile float lateral;
 private volatile boolean foreground;
 private int rotation;
 private static final String HOME = "file:///android_asset/index.html";
 private void immersive() {
    getWindow().getDecorView().setSystemUiVisibility(
        View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY|View.SYSTEM_UI_FLAG_FULLSCREEN
        |View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_LAYOUT_STABLE
        |View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    rotation = getWindowManager().getDefaultDisplay().getRotation();
 }
 public final class Controls {
   @JavascriptInterface public float tilt() { return lateral; }
   @JavascriptInterface public void exitGame() {
     runOnUiThread(new Runnable(){ public void run(){ closeGame(); }});
   }
 }
 @Override protected void onCreate(Bundle state){
   super.onCreate(state);
   setVolumeControlStream(AudioManager.STREAM_MUSIC);
   getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
   immersive();
   manager=(SensorManager)getSystemService(SENSOR_SERVICE);
   gravity=manager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
   web=new WebView(this);
   web.setBackgroundColor(Color.rgb(118,198,235));
   WebSettings settings=web.getSettings();
   settings.setJavaScriptEnabled(true);
   settings.setDomStorageEnabled(true);
   settings.setAllowFileAccess(false);
   settings.setAllowContentAccess(false);
   settings.setBlockNetworkLoads(true);
   settings.setSupportZoom(false);
   settings.setMediaPlaybackRequiresUserGesture(true);
   web.setVerticalScrollBarEnabled(false);
   web.setHorizontalScrollBarEnabled(false);
   web.setWebViewClient(new WebViewClient(){
     @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){ return true; }
     @Override public boolean shouldOverrideUrlLoading(WebView w,String url){ return true; }
   });
   web.setWebChromeClient(new WebChromeClient());
   web.addJavascriptInterface(new Controls(),"QuarryHost");
   setContentView(web);web.post(new Runnable(){public void run(){if(web!=null){web.requestFocus();web.loadUrl(HOME);}}});
 }
 @Override public void onWindowFocusChanged(boolean focus){
    super.onWindowFocusChanged(focus);if(focus){immersive();if(foreground && web!=null){web.requestFocus();web.evaluateJavascript("window.quarryResume && window.quarryResume()",null);}}
 }
 @Override public void onConfigurationChanged(android.content.res.Configuration config){
   super.onConfigurationChanged(config);immersive();lateral=0;
 }
 @Override public void onSensorChanged(SensorEvent event){
    if(!foreground)return;
    float x=event.values[0],y=event.values[1],g;
    rotation=getWindowManager().getDefaultDisplay().getRotation();
    switch(rotation){
      case Surface.ROTATION_90:g=y;break;
      case Surface.ROTATION_180:g=x;break;
      case Surface.ROTATION_270:g=-y;break;
      default:g=-x;
    }
    lateral+=(g/SensorManager.GRAVITY_EARTH-lateral)*.32f;
 }
 @Override public void onAccuracyChanged(Sensor s,int value){}
 @Override protected void onResume(){
   super.onResume();foreground=true;immersive();
   if(gravity!=null)manager.registerListener(this,gravity,SensorManager.SENSOR_DELAY_GAME);
   if(web!=null){web.onResume();web.evaluateJavascript("window.quarryResume && window.quarryResume()",null);}
 }
 @Override protected void onPause(){
   foreground=false;manager.unregisterListener(this);
   if(web!=null){web.evaluateJavascript("window.quarryPause && window.quarryPause()",null);web.onPause();}
   super.onPause();
 }
 private void closeGame(){
    if(!isFinishing()){foreground=false;manager.unregisterListener(this);finishAndRemoveTask();}
 }
 @Override public void onBackPressed(){closeGame();}
 @Override protected void onDestroy(){
   if(web!=null){
    web.removeJavascriptInterface("QuarryHost");web.stopLoading();
    ((ViewGroup)web.getParent()).removeView(web);web.destroy();web=null;
   }
   super.onDestroy();
 }
}


