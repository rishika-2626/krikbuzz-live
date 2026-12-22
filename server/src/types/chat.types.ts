export interface ChatMessageData {
  id: string;
  matchId: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: string;
}

export interface ChatEvent extends ChatMessageData {
  type: "chat";
}