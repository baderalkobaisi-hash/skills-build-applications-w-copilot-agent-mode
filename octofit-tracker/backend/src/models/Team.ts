import { Schema, model } from 'mongoose';

const teamSchema = new Schema({
  name: { type: String, required: true, validate: (value: string) => value.trim().length > 0 },
  mascot: { type: String, required: true, validate: (value: string) => value.trim().length > 0 },
  members: { type: [{ type: Schema.Types.ObjectId, ref: 'User' }], default: [] },
});

export const Team = model('Team', teamSchema);
