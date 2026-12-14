/**
 * @jest-environment jsdom
 */

'use strict';

// The email's name in the top bar, renamed in place: the server's name once
// it accepts, the name it had when it refuses.

jest.mock('jquery', () => ({ ajax: jest.fn() }));

const $ = require('jquery');
const ko = require('knockout');
const handleCreationName = require('../../../packages/editor/src/js/ext/badsender-edit-title.js');

function setUp() {
  const vm = {
    metadata: { name: 'Spring sale', url: { update: '/api/mailings/m1' } },
    currentUser: ko.observable({ capabilities: ['mailing.organize'] }),
    t: (key) => key,
    notifier: { info: jest.fn(), success: jest.fn(), error: jest.fn() },
  };
  handleCreationName(vm);
  return vm;
}

function rename(vm, name) {
  vm.enableEditCreationName();
  vm.metadata.name(name);
  vm.saveEditCreationName();
  return $.ajax.mock.calls[$.ajax.mock.calls.length - 1][0];
}

beforeEach(() => jest.clearAllMocks());

describe('renaming the email from the top bar', () => {
  it('keeps the name the server sends back', () => {
    const vm = setUp();
    const request = rename(vm, 'Summer sale');
    request.success({ metadata: { name: 'Summer sale' } });
    request.complete();

    expect(vm.creationName()).toBe('Summer sale');
    expect(vm.titleMode()).toBe('show');
  });

  it('puts the name back when the server refuses it', () => {
    const vm = setUp();
    const request = rename(vm, 'Summer sale');
    request.error();
    request.complete();

    expect(vm.creationName()).toBe('Spring sale');
    expect(vm.notifier.error).toHaveBeenCalledWith('edit-title-ajax-fail');
    expect(vm.titleMode()).toBe('show');
  });
});
