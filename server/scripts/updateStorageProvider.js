import mongoose from 'mongoose';
import * as dotenv from 'dotenv';
import Settings from '../models/Settings.js';

dotenv.config();

const updateStorageProvider = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGO_URL, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('✅ Connected to MongoDB');

    // Find existing settings
    let settings = await Settings.findOne();

    if (!settings) {
      // Create new settings with local as default
      settings = await Settings.create({
        storageProvider: 'local',
        localStorageConfig: {
          enabled: true,
        },
        youtubeConfig: {
          enabled: false,
        },
      });
      console.log(
        '✅ Created new settings document with local storage as default'
      );
    } else {
      // Update existing settings to use local storage
      settings.storageProvider = 'local';

      // Ensure local storage config exists
      if (!settings.localStorageConfig) {
        settings.localStorageConfig = {
          enabled: true,
        };
      } else {
        settings.localStorageConfig.enabled = true;
      }

      await settings.save();
      console.log(
        '✅ Updated existing settings to use local storage as default'
      );
    }

    const db = mongoose.connection.db;

    // Image posts used to be labelled 'cloudinary' even when saved on this
    // server, so their files were left behind when the post was deleted
    const { modifiedCount } = await db.collection('videos').updateMany(
      {
        storageProvider: 'cloudinary',
        videoUrl: { $not: /res\.cloudinary\.com/ },
        images: { $not: /res\.cloudinary\.com/ },
        'videoUrl.url': { $not: /res\.cloudinary\.com/ },
        'images.url': { $not: /res\.cloudinary\.com/ },
      },
      { $set: { storageProvider: 'local' } }
    );
    console.log(`✅ Corrected ${modifiedCount} post(s) labelled as Cloudinary`);

    // Report anything still hosted on Cloudinary
    console.log('\n🔎 Records that still link to Cloudinary:');
    let cloudinaryRecords = 0;
    for (const { name } of await db.listCollections().toArray()) {
      let count = 0;
      for await (const doc of db.collection(name).find()) {
        if (JSON.stringify(doc).includes('res.cloudinary.com')) count++;
      }
      if (count) console.log(`   ${name}: ${count}`);
      cloudinaryRecords += count;
    }
    if (!cloudinaryRecords) console.log('   none');

    console.log('\n📊 Current Settings:');
    console.log(`   Storage Provider: ${settings.storageProvider}`);
    console.log(
      `   Local Storage Enabled: ${settings.localStorageConfig.enabled}`
    );
    console.log(`   YouTube Enabled: ${settings.youtubeConfig.enabled}`);

    console.log('\n🎉 Storage provider updated successfully!');
    console.log('   New uploads will now use local VPS storage by default.');

    process.exit(0);
  } catch (error) {
    console.error('❌ Error updating storage provider:', error);
    process.exit(1);
  }
};

updateStorageProvider();
