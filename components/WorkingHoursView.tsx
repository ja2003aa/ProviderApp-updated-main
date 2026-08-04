import React from 'react';
import { useTabScreenBottomPadding } from '../hooks/useTabScreenBottomPadding';
import { WorkingHoursProvider } from './working-hours/WorkingHoursContext';
import { WorkingHoursStack } from './working-hours/WorkingHoursStack';

export default function WorkingHoursView({ employeeId: initialEmployeeId }: { employeeId: string }) {
  const tabBottomPadding = useTabScreenBottomPadding();

  return (
    <WorkingHoursProvider employeeId={initialEmployeeId} tabBottomPadding={tabBottomPadding}>
      <WorkingHoursStack />
    </WorkingHoursProvider>
  );
}
