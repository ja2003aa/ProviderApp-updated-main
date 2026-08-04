import React, { forwardRef } from 'react';
import { TextInput, TextInputProps } from 'react-native';

const toEnglishDigits = (str: string): string => {
  if (typeof str !== 'string') return str;
  return str.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString());
};

export const CustomTextInput = forwardRef<TextInput, TextInputProps>((props, ref) => {
  const { onChangeText, ...rest } = props;

  const handleChangeText = (text: string) => {
    if (onChangeText) {
      onChangeText(toEnglishDigits(text));
    }
  };

  return <TextInput ref={ref} onChangeText={handleChangeText} {...rest} />;
});

CustomTextInput.displayName = 'CustomTextInput';
