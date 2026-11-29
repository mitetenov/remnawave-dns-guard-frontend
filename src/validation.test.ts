import {expect,it} from 'vitest';
import {validationMessage} from './validation';

it('uses the field labels from the server connection form',()=>{
 expect(validationMessage('Invalid request fields: username','/servers'))
  .toBe('Проверьте поле «Логин».');
 expect(validationMessage('Invalid request fields: address','/servers/host-key'))
  .toBe('Проверьте поле «Адрес».');
});
