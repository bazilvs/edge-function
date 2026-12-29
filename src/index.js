/*
Copyright 2025 Adobe. All rights reserved.
This file is licensed to you under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License. You may obtain a copy
of the License at http://www.apache.org/licenses/LICENSE-2.0
 
Unless required by applicable law or agreed to in writing, software distributed under
the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
OF ANY KIND, either express or implied. See the License for the specific language
governing permissions and limitations under the License.
*/

/// <reference types="@fastly/js-compute" />

import * as response from './lib/response.js';
import { KVStore } from 'fastly:kv-store';
import { log } from './lib/log.js';
import { weatherHandler } from "./weather.js";
import { taggedListHandler } from './tagged-pages.js';

addEventListener("fetch", (event) => event.respondWith(handleRequest(event)));

async function handleRequest(event) {
  const req = event.request;
  const url = new URL(req.url);

  let finalResponse;
  const corsHeaders = {
    'Access-Control-Allow-Origin': 'http://localhost:3000',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  try {
    // Handle CORS preflight
    if (
      url.pathname === "/api/form-submit" &&
      req.method === "OPTIONS"
    ) {
      finalResponse = new Response(null, {
        status: 204,
        headers: corsHeaders,
      });
    }

    // Existing route matching
    else if (url.pathname === "/" && req.method === "GET") {
      finalResponse = new Response("Hello World from the edge!", { status: 200 });
    }
    else if (url.pathname === "/hello-world" && req.method === "GET") {
      finalResponse = new Response("Hello All!!!!!!!!!!", {
        status: 200
      });
    }
    else if (
      url.pathname === '/api/tagged-pages'
      && req.method === 'GET'
    ) {
      finalResponse = await taggedListHandler(req);
    }
    else if (
      url.pathname === "/api/form-submit" &&
      req.method === "GET"
    ) {
      const kv = new KVStore('kv_default');

      const entry = await kv.get('latest-form-submission');

      if (!entry) {
        finalResponse = new Response(
          JSON.stringify({
            message: 'No form submitted yet'
          }),
          {
            status: 404,
            headers: {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store'
            }
          }
        );
      } else {
        const savedData = await entry.json();

        finalResponse = new Response(
          JSON.stringify(savedData),
          {
            status: 200,
            headers: {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store'
            }
          }
        );
      }
    }
    else if (
      url.pathname === "/api/form-submit" &&
      req.method === "POST"
    ) {
      let formData;

      try {
        formData = await req.json();
      } catch {
        finalResponse = new Response(
          JSON.stringify({ error: "Invalid JSON" }),
          {
            status: 400,
            headers: {
              "Content-Type": "application/json"
            }
          }
        );
      }

      if (!finalResponse) {
        const title = typeof formData?.title === 'string'
          ? formData.title.trim()
          : '';

        const body = typeof formData?.body === 'string'
          ? formData.body.trim()
          : '';

        if (
          typeof title !== "string" ||
          typeof body !== "string" ||
          !title ||
          !body ||
          title.length > 200 ||
          body.length > 2000
        ) {
          finalResponse = new Response(
            JSON.stringify({ error: "Invalid form fields" }),
            {
              status: 400,
              headers: {
                "Content-Type": "application/json"
              }
            }
          );
        } else {
          const apiResponse = await fetch(
            "https://jsonplaceholder.typicode.com/posts",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json"
              },
              body: JSON.stringify({
                title,
                body,
                userId: 1
              })
            }
          );

          const apiData = await apiResponse.json();
          if (apiResponse.ok) {
            const kv = new KVStore('kv_default');

            await kv.put(
              'latest-form-submission',
              JSON.stringify(apiData)
            );
          }

          finalResponse = new Response(
            JSON.stringify(apiData),
            {
              status: apiResponse.status,
              headers: {
                "Content-Type": "application/json"
              }
            }
          );
        }
      }
    }
    else if (url.pathname === "/weather" && req.method === "GET") {
      finalResponse = await weatherHandler(req, event.client);
    } else {
      finalResponse = response.notFound();
    }
  } catch (err) {
    console.log(err);
    finalResponse = response.error();
  }

  // Add CORS headers to form API responses
  if (url.pathname === "/api/form-submit") {
    Object.entries(corsHeaders).forEach(([key, value]) => {
      finalResponse.headers.set(key, value);
    });
  }

  // Log the request and response
  log(req, finalResponse);

  return finalResponse;
}