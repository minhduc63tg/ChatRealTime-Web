import { EmptyState } from "@/components/ui/primitives";

/** Desktop: khung phải khi chưa chọn hội thoại (màn nhỏ chỉ hiện danh sách). */
export default function MessagesIndex() {
  return (
    <div className="hidden h-full items-center justify-center md:flex">
      <EmptyState icon="chat" title="Chọn một cuộc trò chuyện" description="Chọn hội thoại bên trái hoặc bắt đầu cuộc trò chuyện mới." />
    </div>
  );
}
