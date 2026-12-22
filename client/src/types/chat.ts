export interface ChatMessage {
  id: string;
  matchId: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: string;
}

export interface ChatEvent extends ChatMessage {
  type: "chat";
}

export interface ChatHistoryResponse {
  messages: ChatMessage[];
}

export interface ChatMessageResponse {
  message: ChatMessage;
}

export interface ChatMessageInput {
  text: string;
}