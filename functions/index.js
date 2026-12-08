const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const admin = require("firebase-admin");
const cloudinary = require("cloudinary").v2;
const crypto = require("crypto");

admin.initializeApp();

const CLOUDINARY_API_KEY = defineSecret("CLOUDINARY_API_KEY");
const CLOUDINARY_API_SECRET = defineSecret("CLOUDINARY_API_SECRET");
const MASTER_EMAIL = defineSecret("MASTER_EMAIL");

exports.createCloudinarySignature = onRequest(
  {
    region: "asia-southeast1",
    secrets: [CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, MASTER_EMAIL]
  },
  async (req, res) => {
    res.set("Access-Control-Allow-Origin", "*");
    res.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
    res.set("Access-Control-Allow-Methods", "POST, OPTIONS");

    if (req.method === "OPTIONS") return res.status(204).send("");
    if (req.method !== "POST") return res.status(405).json({error:"Method not allowed"});

    try {
      const header = req.get("Authorization") || "";
      const token = header.startsWith("Bearer ") ? header.slice(7) : "";
      if (!token) return res.status(401).json({error:"Sign-in required"});

      const user = await admin.auth().verifyIdToken(token);
      if (!user.email || user.email.toLowerCase() !== MASTER_EMAIL.value().toLowerCase()) {
        return res.status(403).json({error:"Only the master account can upload photos"});
      }

      const itemId = String(req.body?.itemId || "");
      if (!/^[a-zA-Z0-9_-]{1,80}$/.test(itemId)) {
        return res.status(400).json({error:"Invalid item ID"});
      }

      const timestamp = Math.floor(Date.now() / 1000);
      const folder = `inventory/${user.uid}/${itemId}`;
      const publicId = `${itemId}_${crypto.randomBytes(8).toString("hex")}`;
      const params = {timestamp, folder, public_id:publicId};
      const signature = cloudinary.utils.api_sign_request(params, CLOUDINARY_API_SECRET.value());

      return res.json({
        cloud_name:"dg0tuchb",
        api_key:CLOUDINARY_API_KEY.value(),
        timestamp,
        folder,
        public_id:publicId,
        signature
      });
    } catch (error) {
      console.error("Cloudinary signing error:", error);
      return res.status(401).json({error:"Upload authorization failed"});
    }
  }
);
