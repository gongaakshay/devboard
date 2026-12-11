import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AIChat } from './AIChat';

const state = vi.hoisted(() => ({ stream: vi.fn() }));

vi.mock('../../hooks/useAIStream', () => ({
  useAIStream: () => ({
    text: '',
    isStreaming: false,
    error: null,
    stream: state.stream,
    abort: vi.fn(),
  }),
}));

describe('AIChat', () => {
  beforeEach(() => state.stream.mockReset());

  it('sends a suggested question for the selected project', async () => {
    const user = userEvent.setup();
    render(<AIChat projectId={18} />);

    await user.click(screen.getByRole('button', { name: 'Which tasks are currently blocked?' }));

    expect(state.stream).toHaveBeenCalledWith('ask', {
      project_id: 18,
      question: 'Which tasks are currently blocked?',
    });
  });
});
