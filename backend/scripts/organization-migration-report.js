import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

const TENANT_COLLECTIONS = [
  'companies',
  'contacts',
  'leads',
  'activities',
  'intentsnapshots',
  'campaigns',
  'campaignaccounts',
  'tasks',
  'notifications'
];

async function summarizeCollection(name) {
  const collection = mongoose.connection.db.collection(name);
  const exists = await mongoose.connection.db.listCollections({ name }).hasNext();
  if (!exists) return { collection: name, exists: false, documents: 0, missingOrganizationId: 0 };
  const [documents, missingOrganizationId] = await Promise.all([
    collection.countDocuments({}),
    collection.countDocuments({ $or: [{ organizationId: { $exists: false } }, { organizationId: null }] })
  ]);
  return { collection: name, exists: true, documents, missingOrganizationId };
}

async function main() {
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  try {
    const collections = [];
    for (const name of TENANT_COLLECTIONS) collections.push(await summarizeCollection(name));

    const users = await mongoose.connection.db.collection('users').countDocuments({});
    const organizations = await mongoose.connection.db.collection('organizations').countDocuments({});
    const memberships = await mongoose.connection.db.collection('organizationmemberships').countDocuments({});

    const report = {
      mode: 'READ_ONLY_DRY_RUN',
      generatedAt: new Date().toISOString(),
      database: mongoose.connection.name,
      summary: {
        users,
        organizations,
        memberships,
        tenantDocuments: collections.reduce((sum, item) => sum + item.documents, 0),
        documentsMissingOrganizationId: collections.reduce((sum, item) => sum + item.missingOrganizationId, 0)
      },
      collections,
      nextStep: 'Create and review an explicit legacy workspace-to-organization mapping. This report performs no writes.'
    };

    console.log(JSON.stringify(report, null, 2));
  } finally {
    await mongoose.disconnect();
  }
}

main().catch(async (error) => {
  console.error('Organization migration dry-run failed:', error.message);
  await mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
});
