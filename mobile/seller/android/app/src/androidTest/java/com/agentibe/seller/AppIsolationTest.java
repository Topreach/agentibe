package com.agentibe.seller;
import static org.junit.Assert.*;
import android.content.Context;
import android.graphics.drawable.AdaptiveIconDrawable;
import android.os.Build;
import androidx.test.core.app.ActivityScenario;
import android.content.pm.ApplicationInfo;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.nio.charset.StandardCharsets;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import org.junit.Test;
import org.junit.runner.RunWith;
@RunWith(AndroidJUnit4.class)
public class AppIsolationTest {
 private String asset(Context context, String path) throws Exception {
  try (BufferedReader reader = new BufferedReader(new InputStreamReader(context.getAssets().open(path), StandardCharsets.UTF_8))) {
   StringBuilder content = new StringBuilder(); String line;
   while ((line = reader.readLine()) != null) content.append(line).append('\n');
   return content.toString();
  }
 }
 @Test public void packageAndLocalBundleAreIsolated() throws Exception {
  Context context=InstrumentationRegistry.getInstrumentation().getTargetContext();
  assertEquals("com.agentibe.seller",context.getPackageName());
  assertEquals(0,context.getApplicationInfo().flags & ApplicationInfo.FLAG_ALLOW_BACKUP);
  String html=asset(context,"public/index.html");
  assertTrue(html.contains("/native.js"));
  assertTrue(html.contains("Content-Security-Policy"));
  assertFalse(html.contains("operations.js"));
  String routing=asset(context,"public/native-route.js");
  assertTrue(routing.contains("dataset.role=\"supplier\""));
 }

 @Test public void launcherSupportsAdaptiveAndThemedIcons() {
  Context context=InstrumentationRegistry.getInstrumentation().getTargetContext();
  android.graphics.drawable.Drawable icon=context.getApplicationInfo().loadIcon(context.getPackageManager());
  assertTrue(icon instanceof AdaptiveIconDrawable);
  if(Build.VERSION.SDK_INT>=33) assertNotNull(((AdaptiveIconDrawable)icon).getMonochrome());
 }
 @Test public void webViewRespectsSystemTextScale() {
  try(ActivityScenario<MainActivity> scenario=ActivityScenario.launch(MainActivity.class)) {
   scenario.onActivity(activity -> assertEquals(Math.max(50,Math.round(activity.getResources().getConfiguration().fontScale*100)),activity.getBridge().getWebView().getSettings().getTextZoom()));
  }
 }
}
