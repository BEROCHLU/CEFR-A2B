export interface PhraseItem {
  id: number;
  text: string;
  answer: string;
}

export interface CategoryGroup {
  category: string;
  items: PhraseItem[];
}

export interface FlattenedQuestion extends PhraseItem {
  category: string;
}

export interface DatasetConfigItem {
  name: string;
  data: CategoryGroup[];
}

export interface BookmarkItem {
  id: string;
  questionId: number | string;
  category: string;
  japanese: string;
  userEnglish: string;
  userQuestion: string;
  aiAnswer: string;
  model?: string;
  thinkingLevel?: string;
  createdAt: number;
}
