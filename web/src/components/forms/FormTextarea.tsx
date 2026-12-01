import type { ComponentProps } from "react";
import type { Control, FieldPath, FieldValues } from "react-hook-form";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";

type Props<T extends FieldValues> = {
  control: Control<T>;
  name: FieldPath<T>;
  label?: string;
} & Omit<ComponentProps<typeof Textarea>, "name">;

export function FormTextarea<T extends FieldValues>({
  control,
  name,
  label,
  ...textareaProps
}: Props<T>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          {label && <FormLabel>{label}</FormLabel>}
          <FormControl>
            <Textarea {...field} {...textareaProps} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
