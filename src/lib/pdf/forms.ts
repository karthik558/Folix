import {
  PDFDocument,
  PDFTextField,
  PDFCheckBox,
  PDFRadioGroup,
  PDFDropdown,
} from 'pdf-lib';
import { FormFieldItem, FormFieldType } from '@/types/pdf';

export async function getFormFields(pdfBytes: Uint8Array): Promise<FormFieldItem[]> {
  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const form = pdfDoc.getForm();
  const fields = form.getFields();
  const pages = pdfDoc.getPages();
  const result: FormFieldItem[] = [];

  for (let idx = 0; idx < fields.length; idx++) {
    const field = fields[idx];
    const name = field.getName();
    let type: FormFieldType = 'text';
    let value: string | boolean = '';
    let options: string[] | undefined;

    if (field instanceof PDFTextField) {
      type = 'text';
      value = field.getText() || '';
    } else if (field instanceof PDFCheckBox) {
      type = 'checkbox';
      value = field.isChecked();
    } else if (field instanceof PDFRadioGroup) {
      type = 'radio';
      value = field.getSelected() || '';
      options = field.getOptions();
    } else if (field instanceof PDFDropdown) {
      type = 'dropdown';
      value = field.getSelected()[0] || '';
      options = field.getOptions();
    }

    // Attempt to extract true widget geometry from PDF annotations
    let pageIndex = 0;
    let x = 60;
    let y = 120 + idx * 50;
    let width = type === 'checkbox' ? 20 : 200;
    let height = type === 'checkbox' ? 20 : 28;

    try {
      const widgets = (field as any).acroField?.getWidgets?.() || [];
      if (widgets.length > 0) {
        const rect = widgets[0].getRectangle();
        const pRef = (widgets[0] as any).P?.();
        if (pRef) {
          const pIdx = pages.findIndex((p) => p.ref === pRef);
          if (pIdx >= 0) pageIndex = pIdx;
        }
        const pHeight = pages[pageIndex]?.getHeight() || 842;
        if (rect && rect.width > 0 && rect.height > 0) {
          x = Math.round(rect.x);
          y = Math.round(pHeight - rect.y - rect.height);
          width = Math.round(rect.width);
          height = Math.round(rect.height);
        }
      }
    } catch (_) {}

    result.push({
      id: `field_${name}_${idx}`,
      name,
      type,
      pageIndex,
      x,
      y,
      width,
      height,
      value,
      options,
      readOnly: field.isReadOnly(),
    });
  }

  return result;
}

export async function fillFormFields(
  pdfBytes: Uint8Array,
  values: Record<string, string | boolean>
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const form = pdfDoc.getForm();

  for (const [name, val] of Object.entries(values)) {
    try {
      const field = form.getField(name);
      if (field instanceof PDFTextField) {
        field.setText(String(val));
      } else if (field instanceof PDFCheckBox) {
        if (Boolean(val)) field.check();
        else field.uncheck();
      } else if (field instanceof PDFRadioGroup) {
        field.select(String(val));
      } else if (field instanceof PDFDropdown) {
        field.select(String(val));
      }
    } catch (e) {
      console.warn(`Could not set field ${name}:`, e);
    }
  }

  return await pdfDoc.save();
}

export async function flattenForm(pdfBytes: Uint8Array): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const form = pdfDoc.getForm();
  form.flatten();
  return await pdfDoc.save();
}

export async function addNewFormFields(
  pdfBytes: Uint8Array,
  fieldsToAdd: FormFieldItem[]
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const form = pdfDoc.getForm();
  const pages = pdfDoc.getPages();

  for (const item of fieldsToAdd) {
    if (item.pageIndex < 0 || item.pageIndex >= pages.length) continue;
    const page = pages[item.pageIndex];
    const pageHeight = page.getHeight();
    const pdfY = pageHeight - item.y - item.height;

    // Safely remove if existing field has the same name
    try {
      const existing = form.getField(item.name);
      if (existing) form.removeField(existing);
    } catch (_) {}

    if (item.type === 'text') {
      const textField = form.createTextField(item.name);
      if (item.value) textField.setText(String(item.value));
      textField.addToPage(page, {
        x: item.x,
        y: pdfY,
        width: item.width,
        height: item.height,
      });
    } else if (item.type === 'checkbox') {
      const checkBox = form.createCheckBox(item.name);
      if (item.value) checkBox.check();
      checkBox.addToPage(page, {
        x: item.x,
        y: pdfY,
        width: item.width,
        height: item.height,
      });
    } else if (item.type === 'dropdown') {
      const dropdown = form.createDropdown(item.name);
      if (item.options && item.options.length > 0) {
        dropdown.setOptions(item.options);
        if (item.value) dropdown.select(String(item.value));
      }
      dropdown.addToPage(page, {
        x: item.x,
        y: pdfY,
        width: item.width,
        height: item.height,
      });
    }
  }

  return await pdfDoc.save();
}

/**
 * Updates all form fields in the PDF document with new coordinates, pages, and values.
 */
export async function updateFormFieldsInPdf(
  pdfBytes: Uint8Array,
  allFields: FormFieldItem[]
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const form = pdfDoc.getForm();
  const pages = pdfDoc.getPages();

  // Remove existing fields from the form
  const existingFields = form.getFields();
  for (const ef of existingFields) {
    try {
      form.removeField(ef);
    } catch (_) {}
  }

  // Re-add all fields with their current exact coordinates and values
  for (const item of allFields) {
    if (item.pageIndex < 0 || item.pageIndex >= pages.length) continue;
    const page = pages[item.pageIndex];
    const pageHeight = page.getHeight();
    const pdfY = pageHeight - item.y - item.height;

    try {
      if (item.type === 'text') {
        const textField = form.createTextField(item.name);
        if (item.value) textField.setText(String(item.value));
        textField.addToPage(page, {
          x: item.x,
          y: pdfY,
          width: item.width,
          height: item.height,
        });
      } else if (item.type === 'checkbox') {
        const checkBox = form.createCheckBox(item.name);
        if (item.value) checkBox.check();
        checkBox.addToPage(page, {
          x: item.x,
          y: pdfY,
          width: item.width,
          height: item.height,
        });
      } else if (item.type === 'dropdown') {
        const dropdown = form.createDropdown(item.name);
        if (item.options && item.options.length > 0) {
          dropdown.setOptions(item.options);
          if (item.value) dropdown.select(String(item.value));
        }
        dropdown.addToPage(page, {
          x: item.x,
          y: pdfY,
          width: item.width,
          height: item.height,
        });
      }
    } catch (err) {
      console.warn(`Could not add field ${item.name}:`, err);
    }
  }

  return await pdfDoc.save();
}

export async function exportFormDataJson(pdfBytes: Uint8Array): Promise<Record<string, unknown>> {
  const fields = await getFormFields(pdfBytes);
  const data: Record<string, unknown> = {};
  for (const f of fields) {
    data[f.name] = f.value;
  }
  return data;
}

export async function exportFormDataCsv(pdfBytes: Uint8Array): Promise<string> {
  const fields = await getFormFields(pdfBytes);
  const rows = ['FieldName,FieldType,Value,Required'];
  for (const f of fields) {
    const cleanVal = String(f.value || '').replace(/"/g, '""');
    rows.push(`"${f.name}","${f.type}","${cleanVal}","${f.required ? 'true' : 'false'}"`);
  }
  return rows.join('\n');
}

/**
 * Creates a new blank PDF and adds interactive AcroForm fields
 */
export async function createInteractiveFormDocument(
  title: string,
  fields: FormFieldItem[]
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4 portrait
  const form = pdfDoc.getForm();

  // Add Title
  page.drawText(title, {
    x: 50,
    y: 780,
    size: 20,
    color: { type: 'RGB', red: 0.1, green: 0.1, blue: 0.1 } as any,
  });

  page.drawText('Please complete all required fields below.', {
    x: 50,
    y: 760,
    size: 10,
    color: { type: 'RGB', red: 0.4, green: 0.4, blue: 0.4 } as any,
  });

  for (const item of fields) {
    const pageHeight = 841.89;
    const pdfY = pageHeight - item.y - item.height;

    // Draw field label above widget
    page.drawText(item.name.replace(/_/g, ' ').toUpperCase(), {
      x: item.x,
      y: pdfY + item.height + 4,
      size: 8,
      color: { type: 'RGB', red: 0.3, green: 0.3, blue: 0.3 } as any,
    });

    if (item.type === 'text') {
      const tf = form.createTextField(item.name);
      if (item.value) tf.setText(String(item.value));
      tf.addToPage(page, {
        x: item.x,
        y: pdfY,
        width: item.width,
        height: item.height,
      });
    } else if (item.type === 'checkbox') {
      const cb = form.createCheckBox(item.name);
      if (item.value) cb.check();
      cb.addToPage(page, {
        x: item.x,
        y: pdfY,
        width: item.width,
        height: item.height,
      });
    } else if (item.type === 'dropdown') {
      const dd = form.createDropdown(item.name);
      if (item.options && item.options.length > 0) {
        dd.setOptions(item.options);
        if (item.value) dd.select(String(item.value));
      }
      dd.addToPage(page, {
        x: item.x,
        y: pdfY,
        width: item.width,
        height: item.height,
      });
    }
  }

  return await pdfDoc.save();
}
