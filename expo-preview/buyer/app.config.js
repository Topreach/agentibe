const {originOf}=require('../policy.cjs');
module.exports={expo:{
  "name": "Agentibe Buyer Bot",
  "slug": "agentibe-buyer-bot-preview",
  "version": "0.1.0",
  "icon": "./assets/icon.png",
  "orientation": "portrait",
  "userInterfaceStyle": "light",
  "scheme": "agentibe-buyer-preview",
  "ios": {
    "supportsTablet": true,
    "bundleIdentifier": "com.agentibe.buyer.preview"
  },
  "android": {
    "package": "com.agentibe.buyer.preview"
  },
  "extra": {
    "agentibeRole": "buyer"
  }
}};
module.exports.expo.extra.agentibeOrigin=originOf(process.env.EXPO_PUBLIC_AGENTIBE_ORIGIN||'https://agentibe.com');
