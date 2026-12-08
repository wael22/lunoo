import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import '@/i18n';
import { ReadingTimer } from '@/features/timer/ReadingTimer';

describe('ReadingTimer', () => {
  it('renders presets and updates countdown when preset clicked', () => {
    render(<ReadingTimer />);
    expect(screen.getByText('10:00')).toBeInTheDocument();
    fireEvent.click(screen.getByText('5m'));
    expect(screen.getByText('05:00')).toBeInTheDocument();
  });
});
