/**
 * Test script for Firebase Admin connection (JavaScript version)
 * 
 * Run with: node scripts/test-firebase-admin.js
 */

const admin = require('firebase-admin');
const path = require('path');
const fs = require('fs');

// Path to service account key
const SERVICE_ACCOUNT_PATH = path.join(__dirname, 'serviceAccountKey.json');

async function testConnection() {
  try {
    console.log('🔌 Testing Firebase Admin connection...\n');

    // Check if service account file exists
    if (!fs.existsSync(SERVICE_ACCOUNT_PATH)) {
      throw new Error(`Service account file not found at: ${SERVICE_ACCOUNT_PATH}`);
    }

    // Read service account
    const serviceAccount = JSON.parse(fs.readFileSync(SERVICE_ACCOUNT_PATH, 'utf8'));

    // Initialize Firebase Admin
    if (admin.apps.length === 0) {
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        projectId: 'jana-algurashi',
      });
    }

    const db = admin.firestore();

    console.log('✅ Firebase Admin initialized successfully');
    console.log(`   Project: jana-algurashi\n`);

    // Test: List existing collections
    console.log('📦 Checking existing collections...');
    const collections = await db.listCollections();
    console.log(`   Found ${collections.length} collections:`);
    collections.forEach(col => {
      console.log(`   - ${col.id}`);
    });
    console.log('');

    // Ask user about collection name
    console.log('💡 Note: If you have an existing collection for providers with a different name,');
    console.log('   we can use that collection instead of creating a new "providers" collection.\n');

    console.log('✅ Connection test completed successfully!');
    console.log('\n🎉 Firebase Admin is working correctly!');

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error(error);
    process.exit(1);
  }
}

// Run tests
testConnection();


