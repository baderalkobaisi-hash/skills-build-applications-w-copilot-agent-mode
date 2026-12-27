import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';

function httpError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

function isObjectId(value: unknown): value is string {
  return typeof value === 'string' && mongoose.Types.ObjectId.isValid(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(_input: unknown) {
  if (!isRecord(_input)) {
    throw httpError(400, 'Activity input is required');
  }

  const { userId, teamId, type, minutes } = _input;
  if (!isObjectId(userId) || !isObjectId(teamId)) {
    throw httpError(400, 'A valid userId and teamId are required');
  }
  if (typeof type !== 'string' || type.trim().length === 0) {
    throw httpError(400, 'A valid activity type is required');
  }
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) {
    throw httpError(400, 'Minutes must be a positive number');
  }

  const [user, team] = await Promise.all([
    User.findById(userId).lean(),
    Team.findById(teamId).lean(),
  ]);
  if (!user) throw httpError(404, 'User not found');
  if (!team) throw httpError(404, 'Team not found');

  const activity = await Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
  return activity.toObject();
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(_input: unknown) {
  if (!isRecord(_input)) {
    throw httpError(400, 'Team input is required');
  }

  const name = typeof _input.name === 'string' ? _input.name.trim() : '';
  if (!name) throw httpError(400, 'Team name is required');

  const mascot = typeof _input.mascot === 'string' ? _input.mascot.trim() : '';
  if (!mascot) throw httpError(400, 'Team mascot is required');
  const submittedMembers = _input.members === undefined ? [] : _input.members;
  if (!Array.isArray(submittedMembers)) {
    throw httpError(400, 'Team members must be an array');
  }
  if (!submittedMembers.every(isObjectId)) {
    throw httpError(400, 'Team members must contain valid user IDs');
  }

  const existingUsers = await User.find({ _id: { $in: submittedMembers } }).select('_id').lean();
  if (existingUsers.length !== new Set(submittedMembers).size) {
    throw httpError(404, 'One or more team members were not found');
  }

  const members = [...new Set(submittedMembers)];
  const team = await Team.create({ name, mascot, members });
  return team.toObject();
}

export async function getLeaderboard() {
  const teams = await Team.find().select('_id name').lean();
  const activities = await Activity.find().select('team points').lean();

  const totals = new Map<string, number>();
  for (const activity of activities) {
    const teamId = activity.team.toString();
    totals.set(teamId, (totals.get(teamId) ?? 0) + (activity.points ?? 0));
  }

  return teams
    .map((team) => ({
      teamName: team.name,
      totalPoints: totals.get(team._id.toString()) ?? 0,
    }))
    .sort((a, b) => b.totalPoints - a.totalPoints || a.teamName.localeCompare(b.teamName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(_userEmail: string) {
  if (typeof _userEmail !== 'string' || _userEmail.trim().length === 0) {
    throw httpError(400, 'User email is required');
  }

  const user = await User.findOne({ email: _userEmail.trim() }).lean();
  if (!user) throw httpError(404, 'User not found');

  const recentActivity = await Activity.findOne({ user: user._id })
    .sort({ occurredAt: -1 })
    .lean();
  const workouts = await Workout.find().lean();

  const activityFocus = recentActivity?.type
    ? ({ run: 'endurance', walk: 'endurance', cycle: 'endurance', strength: 'strength' } as Record<string, string>)[recentActivity.type.toLowerCase()]
    : undefined;
  const desiredFocus = activityFocus ?? user.fitnessGoal;

  const ranked = workouts
    .map((workout) => ({ workout, focusMatch: workout.focus === desiredFocus }))
    .sort((a, b) => Number(b.focusMatch) - Number(a.focusMatch))
    .map(({ workout }) => ({
      ...workout,
      reason: workout.focus === desiredFocus
        ? recentActivity
          ? `Matches your recent ${recentActivity.type} activity and ${user.fitnessGoal} goal.`
          : `Matches your ${user.fitnessGoal} fitness goal.`
        : 'Available workout suggestion.',
    }));

  return ranked;
}

export { User };
