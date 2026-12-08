import React, { useState, useEffect } from 'react';
import { useAuth } from '../lib/auth';
import { Link } from 'react-router-dom';

export default function IslamCenterSettings() {
  const { user } = useAuth();

  const [unitsCompleted, setUnitsCompleted] = useState(0);
  const [totalUnits, setTotalUnits] = useState(100);
  const [xp, setXp] = useState(0);
  const [level, setLevel] = useState(1);
  const [certNumber, setCertNumber] = useState('');
  const [certStatus, setCertStatus] = useState('');

  useEffect(() => {
    const load = () => {
      setTotalUnits(100);
      setUnitsCompleted(0);
      setXp(0);
      setLevel(1);
      setCertNumber('');
      setCertStatus('');
    };

    if (user) {
      load();
    }
  }, [user]);

  const percentage = (unitsCompleted / totalUnits) * 100;

  if (!user) {
    return <div className="p-6 text-center text-muted-foreground">
      <p>Login to view Islamic Center settings.</p>
    </div>;
  }

  return (
    <div className="rounded-lg border border-gray-200 p-6">
      <h3 className="font-medium mb-4 text-violet-600">
        <i className="fas fa-mosque mr-2" /> Islam Center Settings
      </h3>

      <div className="space-y-4">
        <div className="p-4 rounded-lg bg-gray-50 border-b">
          <h4 className="font-medium mb-2">Progress</h4>
          <div className="flex justify-between items-baseline">
            <span>{unitsCompleted}/{totalUnits} units</span>
            <span>{Math.round(percentage)}%</span>
          </div>
          <div>
            <div className="h-2 rounded-full overflow-hidden bg-gray-200">
              <div className="h-full rounded-full bg-violet-500" style={{ width: `${percentage}%` }} aria-valuenow={percentage} aria-valuemin={0} aria-valuemax={100} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-sm text-muted-foreground">
          <div>
            <div>Level</div>
            <div className="font-medium">{level}</div>
          </div>
          <div>
            <div>XP</div>
            <div className="font-medium">{xp}</div>
          </div>
        </div>

        {certNumber && certStatus && (
          <div>
            <div className="text-xs text-muted-foreground">Certificate</div>
            <div className="font-medium">{certNumber}</div>
            <small className="text-xs text-gray-500">{certStatus}</small>
          </div>
        )}

        <div>
          <p className="text-xs text-muted-foreground">Actions</p>
          <div className="mt-1 space-y-1">
            <Link to="/islam" className="btn btn-sm btn-outline block">
              Enter the Center
            </Link>
            <Link to="/islam/learn" className="btn btn-sm btn-outline block">
              Learning Path
            </Link>
            {percentage >= 80 && (
              <Link to="/islam/certificate" className="btn btn-sm btn-primary block">
                View Certificate
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
