import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type Workout = {
  title: string;
  focus?: string;
  minutes?: number;
  difficulty?: string;
  reason?: string;
};

export default function Workouts() {
  const [userEmail, setUserEmail] = useState('mona@example.com');
  const [suggestions, setSuggestions] = useState<Workout[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getJson<{ suggestions: Workout[] }>(`/api/workouts/suggestions/${encodeURIComponent(userEmail)}`)
      .then((data) => {
        if (active) setSuggestions(data.suggestions);
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Unable to load workout suggestions');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [userEmail]);

  return (
    <section className="card h-100" aria-labelledby="workouts-heading">
      <div className="card-body">
        <h2 id="workouts-heading" className="h4">Workout suggestions</h2>
        <p>Recommend workouts from activity patterns.</p>
        <div className="mb-3">
          <label className="form-label" htmlFor="workout-user">User</label>
          <select
            id="workout-user"
            className="form-select"
            value={userEmail}
            onChange={(event) => setUserEmail(event.target.value)}
          >
            <option value="mona@example.com">Mona</option>
            <option value="hubot@example.com">Hubot</option>
          </select>
        </div>
        {loading && <p role="status">Loading workout suggestions...</p>}
        {error && <p role="alert">Unable to load workout suggestions: {error}</p>}
        {!loading && !error && suggestions.length === 0 && <p>No workout suggestions found.</p>}
        {!loading && !error && suggestions.length > 0 && (
          <ul className="list-group">
            {suggestions.map((workout) => (
              <li className="list-group-item" key={workout.title}>
                <strong>{workout.title}</strong>
                {workout.focus && <span> - Focus: {workout.focus}</span>}
                {workout.reason && <p className="mb-0 mt-1">{workout.reason}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
