import { useState } from 'react';
import { IconSparkles, IconSend2, IconPlayerStop } from '@tabler/icons-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { StreamingText } from './StreamingText';
import { useAIStream } from '../../hooks/useAIStream';

const SUGGESTIONS = [
  'Which tasks are currently blocked?',
  'What deadlines are coming up?',
  'What should the team focus on next?',
];

export function AIChat({ projectId }) {
  const [question, setQuestion] = useState('');
  const { text, isStreaming, error, stream, abort } = useAIStream();

  function ask(e) {
    e.preventDefault();
    askQuestion(question);
  }

  function askQuestion(value) {
    const prompt = value.trim();
    if (!prompt || isStreaming) return;
    setQuestion(prompt);
    stream('ask', { project_id: projectId, question: prompt });
  }

  function summarise() {
    stream('summarise', { project_id: projectId });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <IconSparkles size={18} className="text-accent" />
        <h2 className="text-[16px] font-semibold">AI assistant</h2>
        <Button variant="secondary" onClick={summarise} disabled={isStreaming} className="ml-auto">
          Summarise project
        </Button>
      </div>

      <form onSubmit={ask} className="flex gap-2">
        <Input
          name="question"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask anything about this project…"
          className="flex-1"
          disabled={isStreaming}
        />
        {isStreaming ? (
          <Button variant="danger" onClick={abort} type="button" className="inline-flex items-center gap-1">
            <IconPlayerStop size={14} /> Stop
          </Button>
        ) : (
          <Button type="submit" disabled={!question.trim()} className="inline-flex items-center gap-1">
            <IconSend2 size={14} /> Ask
          </Button>
        )}
      </form>

      {!text && !isStreaming && !error && (
        <div>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-ink-400">Suggested questions</p>
          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => askQuestion(suggestion)}
                className="rounded-full border border-ink-100 px-3 py-1.5 text-left text-[12px] text-ink-600 transition hover:border-accent/50 hover:bg-accent-subtle/60 hover:text-accent-strong dark:border-white/10 dark:text-ink-400 dark:hover:bg-accent/10 dark:hover:text-white"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="db-card p-3 text-[12px] text-danger border-danger/40">{error}</div>
      )}

      {(text || isStreaming) && (
        <div className="db-card p-4 rounded-lg">
          <StreamingText text={text} isStreaming={isStreaming} />
        </div>
      )}
    </div>
  );
}
