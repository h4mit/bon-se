// Initializes the Angular TestBed once, so widget specs can test components
// and services with TestBed as well as plain classes.
import '@angular/compiler';
import '@angular/localize/init';
import { afterEach } from 'vitest';
import { getTestBed } from '@angular/core/testing';
import {
   BrowserTestingModule,
   platformBrowserTesting
} from '@angular/platform-browser/testing';

getTestBed().initTestEnvironment(
   BrowserTestingModule,
   platformBrowserTesting()
);

// Angular resets TestBed from a global afterEach, which vitest only defines
// with `globals: true`; this config keeps globals off, so reset explicitly.
afterEach(() => {
   getTestBed().resetTestingModule();
});
