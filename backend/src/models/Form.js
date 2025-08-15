import mongoose from 'mongoose';

const conditionSchema = new mongoose.Schema({
  dependsOnFieldId: String,     // Airtable field id of the *previous* question
  operator: { type: String, enum: ['eq','neq','includes'], default: 'eq' },
  value: mongoose.Schema.Types.Mixed
}, { _id: false });

const questionSchema = new mongoose.Schema({
  airtableFieldId: String,
  label: String,                 // optional override
  type: String,                  // from allowed types
  required: { type: Boolean, default: false },
  order: Number,
  showIf: conditionSchema        // optional
}, { _id: false });

const formSchema = new mongoose.Schema({
  ownerUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  baseId: String,
  tableId: String,
  title: String,
  questions: [questionSchema]
}, { timestamps: true });

export const Form = mongoose.model('Form', formSchema);
