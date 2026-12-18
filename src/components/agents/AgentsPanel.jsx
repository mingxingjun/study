import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import AgentAvatar from './AgentAvatar';
import AgentMessage from './AgentMessage';
import Card from '../ui/Card';
import Reveal from '../ui/Reveal';

/**
 * Agent 面板组件 — 夜航星图版
 * 三列网格，星盘式卡片；点击展开对话历史
 */
const AgentsPanel = ({ agents, className = '', compact = false }) => {
  const [expandedId, setExpandedId] = useState(null);

  const getStatusText = (status) => {
    switch (status) {
      case 'thinking':
        return '思考中';
      case 'working':
        return '工作中';
      case 'speaking':
        return '正在发言';
      case 'idle':
      default:
        return '待命';
    }
  };

  const toggleExpand = (agentId) => {
    setExpandedId(expandedId === agentId ? null : agentId);
  };

  return (
    <div className={`grid ${compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'} gap-5 ${className}`}>
      {agents.map((agent, index) => {
        const isExpanded = expandedId === agent.id;
        const history = agent.history || [];
        const latestMessage = history.length > 0
          ? history[history.length - 1]
          : { content: agent.message, isTyping: agent.status === 'thinking' };

        return (
          <Reveal key={agent.id} delay={index * 90}>
            <Card
              hover
              className="agent-card group h-full cursor-pointer p-5"
              onClick={() => toggleExpand(agent.id)}
              role="button"
              tabIndex={0}
              aria-expanded={isExpanded}
              data-expanded={isExpanded || undefined}
              data-status={agent.status}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  toggleExpand(agent.id);
                }
              }}
            >
              <span className="agent-corner agent-corner-tl" aria-hidden="true" />
              <span className="agent-corner agent-corner-br" aria-hidden="true" />
              <div className="flex items-start gap-3">
                <span className="agent-avatar-wrap flex-shrink-0">
                  <AgentAvatar agent={agent} size="md" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate font-serif text-[18px] tracking-[0.06em] text-[#f4ede0]">{agent.name}</h3>
                    <span className="agent-status flex shrink-0 items-center gap-1.5 whitespace-nowrap">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: agent.color, boxShadow: `0 0 8px ${agent.color}` }}
                      />
                      {getStatusText(agent.status)}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-1 text-xs text-[#aebadb]/55">{agent.description}</p>

                  {!isExpanded && (
                    <p className="agent-line mt-3 line-clamp-2 text-sm leading-relaxed text-[#d5dcf0]/80">
                      {latestMessage.isTyping ? (
                        <span className="text-[#e3cd9c]/55">正在输入...</span>
                      ) : (
                        latestMessage.content
                      )}
                    </p>
                  )}
                </div>
              </div>

              {isExpanded && (
                <div className="expand-in mt-4 border-t border-[#c9a96a]/15 pt-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#e3cd9c]/55">对话历史</span>
                    <ChevronUp size={16} className="text-[#e3cd9c]/55" />
                  </div>
                  <div className="scrollbar-dark max-h-64 space-y-3 overflow-y-auto pr-1">
                    {history.length === 0 ? (
                      <p className="py-4 text-center text-sm text-[#aebadb]/55">暂无对话记录</p>
                    ) : (
                      history.map((msg, idx) => (
                        <AgentMessage
                          key={msg.id || idx}
                          agent={agent}
                          message={msg.content}
                          isTyping={msg.isTyping}
                        />
                      ))
                    )}
                  </div>
                </div>
              )}

              {!isExpanded && (
                <div className="agent-chevron mt-3 flex justify-center">
                  <ChevronDown size={15} />
                </div>
              )}
            </Card>
          </Reveal>
        );
      })}
    </div>
  );
};

export default AgentsPanel;
