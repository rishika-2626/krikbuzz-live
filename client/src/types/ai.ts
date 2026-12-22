export interface AskInput {
  question: string;
}

export interface AskResponse {
  answer: string;
}

export interface AskExchange {
  id: string;
  question: string;
  answer: string;
  createdAt: string;
}