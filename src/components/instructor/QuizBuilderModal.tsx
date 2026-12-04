import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  HelpCircle,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import courseApi, { type QuizQuestionPayload } from '../../api/courseApi';
import type { QuestionResponseDto } from '../../api/mappers/courseMapper';

interface QuizBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  lessonId: string;
  lessonTitle: string;
  onSaved?: () => void;
}

interface QuestionFormState {
  questionText: string;
  explanation: string;
  options: [string, string, string, string];
  correctIndex: number;
}

const EMPTY_FORM: QuestionFormState = {
  questionText: '',
  explanation: '',
  options: ['', '', '', ''],
  correctIndex: 0,
};

/**
 * Modal soạn thảo ngân hàng câu hỏi trắc nghiệm cho bài học QUIZ trong Instructor Studio.
 */
export const QuizBuilderModal: React.FC<QuizBuilderModalProps> = ({
  isOpen,
  onClose,
  lessonId,
  lessonTitle,
  onSaved,
}) => {
  const [questions, setQuestions] = useState<QuestionResponseDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [form, setForm] = useState<QuestionFormState>(EMPTY_FORM);

  const loadQuestions = useCallback(async () => {
    if (!lessonId) return;
    setLoading(true);
    setError(null);
    try {
      const list = await courseApi.getRawQuizQuestions(lessonId);
      setQuestions(list);
    } catch (err: any) {
      setError(err?.message || 'Không tải được danh sách câu hỏi.');
    } finally {
      setLoading(false);
    }
  }, [lessonId]);

  useEffect(() => {
    if (isOpen && lessonId) {
      setEditingQuestionId(null);
      setForm(EMPTY_FORM);
      setSuccessMsg(null);
      void loadQuestions();
    }
  }, [isOpen, lessonId, loadQuestions]);

  if (!isOpen) return null;

  const startEdit = (q: QuestionResponseDto) => {
    const rawAnswers = q.answers ?? [];
    const options: [string, string, string, string] = [
      rawAnswers[0]?.optionText ?? '',
      rawAnswers[1]?.optionText ?? '',
      rawAnswers[2]?.optionText ?? '',
      rawAnswers[3]?.optionText ?? '',
    ];
    const foundCorrect = rawAnswers.findIndex(a => a.isCorrect);
    setEditingQuestionId(q.id);
    setForm({
      questionText: q.questionText ?? '',
      explanation: q.explanation ?? '',
      options,
      correctIndex: foundCorrect >= 0 ? foundCorrect : 0,
    });
    setError(null);
    setSuccessMsg(null);
  };

  const resetForm = () => {
    setEditingQuestionId(null);
    setForm(EMPTY_FORM);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const trimmedQuestion = form.questionText.trim();
    const cleanedAnswers = form.options
      .map((text, idx) => ({
        optionText: text.trim(),
        correct: idx === form.correctIndex,
      }))
      .filter(ans => ans.optionText.length > 0);

    if (!trimmedQuestion) {
      setError('Vui lòng nhập nội dung câu hỏi.');
      return;
    }
    if (cleanedAnswers.length < 2) {
      setError('Cần tối thiểu 2 đáp án không trống.');
      return;
    }
    if (!cleanedAnswers.some(a => a.correct)) {
      setError('Đáp án đúng phải thuộc một phương án không trống.');
      return;
    }

    const payload: QuizQuestionPayload = {
      questionText: trimmedQuestion,
      explanation: form.explanation.trim() || undefined,
      orderIndex: editingQuestionId ? undefined : questions.length + 1,
      answers: cleanedAnswers,
    };

    setSaving(true);
    try {
      if (editingQuestionId) {
        await courseApi.updateQuestion(editingQuestionId, payload);
        setSuccessMsg('Đã cập nhật câu hỏi.');
      } else {
        await courseApi.createBulkQuestions(lessonId, [payload]);
        setSuccessMsg('Đã thêm câu hỏi mới vào bài kiểm tra.');
      }
      resetForm();
      await loadQuestions();
      onSaved?.();
    } catch (err: any) {
      setError(err?.message || 'Không lưu được câu hỏi.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (questionId: string) => {
    if (!window.confirm('Xóa câu hỏi này khỏi bài kiểm tra?')) return;
    setError(null);
    setSuccessMsg(null);
    setSaving(true);
    try {
      await courseApi.deleteQuestion(questionId);
      if (editingQuestionId === questionId) resetForm();
      setSuccessMsg('Đã xóa câu hỏi.');
      await loadQuestions();
      onSaved?.();
    } catch (err: any) {
      setError(err?.message || 'Không xóa được câu hỏi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
      <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-amber-300 font-bold">
                Soạn ngân hàng câu hỏi Quiz
              </p>
              <h3 className="text-sm md:text-base font-bold truncate">{lessonTitle}</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 bg-slate-50">
          {/* Left: Form thêm / sửa câu hỏi */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4 h-fit"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                {editingQuestionId ? <Edit3 className="w-4 h-4 text-indigo-600" /> : <Plus className="w-4 h-4 text-indigo-600" />}
                <span>{editingQuestionId ? 'Chỉnh sửa câu hỏi' : 'Thêm câu hỏi mới'}</span>
              </h4>
              {editingQuestionId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Hủy sửa
                </button>
              )}
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                {error}
              </div>
            )}
            {successMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 font-medium flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">Nội dung câu hỏi *</span>
              <textarea
                rows={3}
                value={form.questionText}
                onChange={e => setForm(prev => ({ ...prev, questionText: e.target.value }))}
                placeholder="Nhập câu hỏi trắc nghiệm..."
                className="w-full p-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-indigo-500"
              />
            </label>

            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-700 block">
                Các đáp án (chọn nút tròn cho đáp án đúng) *
              </span>
              {form.options.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="correctOption"
                    checked={form.correctIndex === idx}
                    onChange={() => setForm(prev => ({ ...prev, correctIndex: idx }))}
                    className="accent-emerald-600 w-4 h-4 cursor-pointer shrink-0"
                    title={`Chọn đáp án ${String.fromCharCode(65 + idx)} là đáp án đúng`}
                  />
                  <input
                    type="text"
                    value={opt}
                    onChange={e => {
                      const next = [...form.options] as [string, string, string, string];
                      next[idx] = e.target.value;
                      setForm(prev => ({ ...prev, options: next }));
                    }}
                    placeholder={`Đáp án ${String.fromCharCode(65 + idx)}`}
                    className={`w-full p-2 rounded-lg border text-xs focus:outline-none focus:border-indigo-500 ${
                      form.correctIndex === idx ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200'
                    }`}
                  />
                </div>
              ))}
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">Giải thích đáp án (tuỳ chọn)</span>
              <textarea
                rows={2}
                value={form.explanation}
                onChange={e => setForm(prev => ({ ...prev, explanation: e.target.value }))}
                placeholder="Giải thích vì sao đáp án đúng..."
                className="w-full p-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-indigo-500"
              />
            </label>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer transition"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{editingQuestionId ? 'Cập nhật câu hỏi' : 'Thêm câu hỏi vào Quiz'}</span>
            </button>
          </form>

          {/* Right: Danh sách câu hỏi hiện có */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900">
                Danh sách câu hỏi ({questions.length})
              </h4>
            </div>

            {loading ? (
              <div className="p-10 bg-white rounded-2xl border border-slate-200 flex items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                <span>Đang tải câu hỏi...</span>
              </div>
            ) : questions.length === 0 ? (
              <div className="p-10 bg-white rounded-2xl border border-dashed border-slate-300 text-center text-xs text-slate-500 space-y-1">
                <p className="font-semibold text-slate-700">Bài kiểm tra chưa có câu hỏi nào.</p>
                <p>Hãy dùng biểu mẫu bên trái để thêm câu hỏi đầu tiên.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {questions.map((q, index) => (
                  <div
                    key={q.id}
                    className={`p-4 bg-white rounded-2xl border shadow-xs space-y-2.5 ${
                      editingQuestionId === q.id ? 'border-indigo-400 ring-2 ring-indigo-100' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-xs font-bold text-slate-900 leading-relaxed">
                        <span className="text-indigo-600 mr-1.5">Câu {index + 1}:</span>
                        {q.questionText}
                      </p>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(q)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition cursor-pointer"
                          title="Chỉnh sửa câu hỏi"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(q.id)}
                          disabled={saving}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer disabled:opacity-40"
                          title="Xóa câu hỏi"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {(q.answers ?? []).map((ans, optIdx) => (
                        <div
                          key={ans.id}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] flex items-center gap-1.5 border ${
                            ans.isCorrect
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 font-semibold'
                              : 'bg-slate-50 border-slate-200/80 text-slate-600'
                          }`}
                        >
                          <span className="font-bold">{String.fromCharCode(65 + optIdx)}.</span>
                          <span className="truncate">{ans.optionText}</span>
                        </div>
                      ))}
                    </div>

                    {q.explanation && (
                      <p className="text-[11px] text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded-lg">
                        <strong className="text-slate-700">Giải thích:</strong> {q.explanation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
