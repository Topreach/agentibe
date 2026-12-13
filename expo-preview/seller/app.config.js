const {originOf}=require('../policy.cjs');
module.exports={expo:{
  "name": "Agentibe Seller Bot",
  "slug": "agentibe-seller-bot-preview",
  "version": "0.1.0",
  "icon": "./assets/icon.png",
  "orientation": "portrait",
  "userInterfaceStyle": "light",
  "scheme": "agentibe-seller-preview",
  "ios": {
    "supportsTablet": true,
    "bundleIdentifier": "com.agentibe.seller.preview"
  },
  "android": {
    "package": "com.agentibe.seller.preview"
  },
  "extra": {
    "agentibeRole": "seller"
  }
}};
module.exports.expo.extra.agentibeOrigin=originOf(process.env.EXPO_PUBLIC_AGENTIBE_ORIGIN||'https://agentibe.com');
