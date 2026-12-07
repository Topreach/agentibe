package com.agentibe.seller;

import android.os.Bundle;
import android.content.res.Configuration;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        applyTextScale();
    }
    private void applyTextScale() {
        if (getBridge() != null) {
            getBridge().getWebView().getSettings().setTextZoom(
                Math.max(50, Math.round(getResources().getConfiguration().fontScale * 100)));
        }
    }
    @Override public void onConfigurationChanged(Configuration configuration) {
        super.onConfigurationChanged(configuration);
        applyTextScale();
    }
}
