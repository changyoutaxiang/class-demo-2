import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '../../../__tests__/setup';
import { AssistantContainer } from '../AssistantContainer';
import type { AssistantState, AssistantActions, AssistantRefs } from '../AssistantContainer';

describe('AssistantContainer', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Mock scrollIntoView
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    server.resetHandlers();
  });

  // Helper component to test Render Props
  function TestConsumer({
    onRender,
  }: {
    onRender?: (state: AssistantState, actions: AssistantActions, refs: AssistantRefs) => void;
  }) {
    return (
      <AssistantContainer>
        {(state, actions, refs) => {
          onRender?.(state, actions, refs);
          return (
            <div>
              <div data-testid="message-count">{state.messages.length}</div>
              <div data-testid="input-value">{state.inputValue}</div>
              <div data-testid="loading">{state.isLoading.toString()}</div>
              <div data-testid="error">{state.error}</div>
              <div data-testid="can-generate">{state.canGenerateProject.toString()}</div>
              <input
                data-testid="input"
                value={state.inputValue}
                onChange={(e) => actions.setInputValue(e.target.value)}
                ref={refs.textareaRef as React.RefObject<HTMLInputElement>}
              />
              <button data-testid="send" onClick={() => actions.sendMessage()}>
                Send
              </button>
              <button data-testid="retry" onClick={actions.retryLastMessage}>
                Retry
              </button>
              <button data-testid="generate" onClick={actions.generateProject}>
                Generate Project
              </button>
              <button data-testid="clear-error" onClick={actions.clearError}>
                Clear Error
              </button>
              <div data-testid="messages-end" ref={refs.messagesEndRef} />
            </div>
          );
        }}
      </AssistantContainer>
    );
  }

  it('should initialize with default state', () => {
    const onRender = vi.fn();
    render(<TestConsumer onRender={onRender} />);

    expect(onRender).toHaveBeenCalled();
    const [state] = onRender.mock.calls[0];

    expect(state.messages).toHaveLength(1);
    expect(state.messages[0].role).toBe('assistant');
    expect(state.messages[0].content).toContain('您好！我是您的 AI 助手');
    expect(state.inputValue).toBe('');
    expect(state.isLoading).toBe(false);
    expect(state.conversationId).toBeNull();
    expect(state.error).toBeNull();
    expect(state.canGenerateProject).toBe(false);
  });

  it('should update input value', async () => {
    const user = userEvent.setup();
    render(<TestConsumer />);

    const input = screen.getByTestId('input');
    await user.type(input, 'Hello');

    expect(screen.getByTestId('input-value')).toHaveTextContent('Hello');
  });

  it('should send message and handle API response', async () => {
    const mockResponse = {
      success: true,
      data: {
        aiResponse: 'Test response',
        conversationId: 'conv-123',
        timestamp: new Date().toISOString(),
        qualityMetrics: {
          confidence: 0.95,
          relevance: 0.9,
          completeness: 0.85,
          decision: 'continue',
        },
      },
    };

    server.use(
      http.post('/api/ai/dialogue', () => {
        return HttpResponse.json(mockResponse);
      })
    );

    const user = userEvent.setup();
    render(<TestConsumer />);

    const input = screen.getByTestId('input');
    await user.type(input, 'Test message');

    const sendButton = screen.getByTestId('send');
    await user.click(sendButton);

    // Wait for response
    await waitFor(
      () => {
        expect(screen.getByTestId('loading')).toHaveTextContent('false');
      },
      { timeout: 3000 }
    );

    // Check if message count increased (initial + user + assistant)
    await waitFor(
      () => {
        expect(screen.getByTestId('message-count')).toHaveTextContent('3');
      },
      { timeout: 3000 }
    );
  });

  it('should handle API error', async () => {
    server.use(
      http.post('/api/ai/dialogue', () => {
        return HttpResponse.error();
      })
    );

    const user = userEvent.setup();
    render(<TestConsumer />);

    const input = screen.getByTestId('input');
    await user.type(input, 'Test message');

    const sendButton = screen.getByTestId('send');
    await user.click(sendButton);

    await waitFor(
      () => {
        expect(screen.getByTestId('error')).toHaveTextContent('网络连接失败');
      },
      { timeout: 3000 }
    );
  });

  it('should not send empty message', async () => {
    const user = userEvent.setup();
    render(<TestConsumer />);

    const sendButton = screen.getByTestId('send');
    await user.click(sendButton);

    // Message count should remain 1 (only initial message)
    expect(screen.getByTestId('message-count')).toHaveTextContent('1');
  });

  it('should retry last failed message', async () => {
    // First request fails
    server.use(
      http.post('/api/ai/dialogue', () => {
        return HttpResponse.error();
      })
    );

    const user = userEvent.setup();
    render(<TestConsumer />);

    const input = screen.getByTestId('input');
    await user.type(input, 'Test message');

    const sendButton = screen.getByTestId('send');
    await user.click(sendButton);

    await waitFor(
      () => {
        expect(screen.getByTestId('error')).toHaveTextContent('网络连接失败');
      },
      { timeout: 3000 }
    );

    // Mock successful retry
    const mockResponse = {
      success: true,
      data: {
        aiResponse: 'Retry successful',
        conversationId: 'conv-123',
        timestamp: new Date().toISOString(),
        qualityMetrics: {
          confidence: 0.95,
          relevance: 0.9,
          completeness: 0.85,
          decision: 'continue',
        },
      },
    };

    server.use(
      http.post('/api/ai/dialogue', () => {
        return HttpResponse.json(mockResponse);
      })
    );

    const retryButton = screen.getByTestId('retry');
    await user.click(retryButton);

    await waitFor(
      () => {
        expect(screen.getByTestId('error')).toHaveTextContent('');
      },
      { timeout: 3000 }
    );
  });

  it('should clear error', async () => {
    server.use(
      http.post('/api/ai/dialogue', () => {
        return HttpResponse.error();
      })
    );

    const user = userEvent.setup();
    render(<TestConsumer />);

    const input = screen.getByTestId('input');
    await user.type(input, 'Test message');

    const sendButton = screen.getByTestId('send');
    await user.click(sendButton);

    await waitFor(
      () => {
        expect(screen.getByTestId('error')).toHaveTextContent('网络连接失败');
      },
      { timeout: 3000 }
    );

    const clearErrorButton = screen.getByTestId('clear-error');
    await user.click(clearErrorButton);

    expect(screen.getByTestId('error')).toHaveTextContent('');
  });

  it('should enable project generation when decision is ready', async () => {
    const mockResponse = {
      success: true,
      data: {
        aiResponse: 'Project details ready',
        conversationId: 'conv-123',
        timestamp: new Date().toISOString(),
        qualityMetrics: {
          confidence: 0.95,
          relevance: 0.9,
          completeness: 0.85,
          decision: 'ready',
        },
      },
    };

    server.use(
      http.post('/api/ai/dialogue', () => {
        return HttpResponse.json(mockResponse);
      })
    );

    const user = userEvent.setup();
    render(<TestConsumer />);

    const input = screen.getByTestId('input');
    await user.type(input, 'Create a project');

    const sendButton = screen.getByTestId('send');
    await user.click(sendButton);

    await waitFor(
      () => {
        expect(screen.getByTestId('can-generate')).toHaveTextContent('true');
      },
      { timeout: 3000 }
    );
  });

  it('should handle authentication error', async () => {
    server.use(
      http.post('/api/ai/dialogue', () => {
        return new HttpResponse(null, { status: 401 });
      })
    );

    const user = userEvent.setup();
    render(<TestConsumer />);

    const input = screen.getByTestId('input');
    await user.type(input, 'Test message');

    const sendButton = screen.getByTestId('send');
    await user.click(sendButton);

    await waitFor(
      () => {
        expect(screen.getByTestId('error')).toHaveTextContent('未授权访问');
      },
      { timeout: 3000 }
    );
  });

  it('should handle server error', async () => {
    server.use(
      http.post('/api/ai/dialogue', () => {
        return new HttpResponse(null, { status: 500 });
      })
    );

    const user = userEvent.setup();
    render(<TestConsumer />);

    const input = screen.getByTestId('input');
    await user.type(input, 'Test message');

    const sendButton = screen.getByTestId('send');
    await user.click(sendButton);

    await waitFor(
      () => {
        expect(screen.getByTestId('error')).toHaveTextContent('服务器内部错误');
      },
      { timeout: 3000 }
    );
  });

  it('should prevent concurrent requests', async () => {
    let requestCount = 0;

    server.use(
      http.post('/api/ai/dialogue', async () => {
        requestCount++;
        // Simulate slow response
        await new Promise((resolve) => setTimeout(resolve, 100));
        return HttpResponse.json({
          success: true,
          data: {
            aiResponse: 'Response',
            conversationId: 'conv-123',
            timestamp: new Date().toISOString(),
            qualityMetrics: {
              confidence: 0.95,
              relevance: 0.9,
              completeness: 0.85,
              decision: 'continue',
            },
          },
        });
      })
    );

    const user = userEvent.setup();
    render(<TestConsumer />);

    const input = screen.getByTestId('input');
    await user.type(input, 'Test message 1');

    const sendButton = screen.getByTestId('send');
    await user.click(sendButton);

    // Try to send another message while loading
    await user.clear(input);
    await user.type(input, 'Test message 2');
    await user.click(sendButton);

    // Wait for completion
    await waitFor(
      () => {
        expect(screen.getByTestId('loading')).toHaveTextContent('false');
      },
      { timeout: 3000 }
    );

    // Should only process the first request
    expect(requestCount).toBe(1);
  });
});
