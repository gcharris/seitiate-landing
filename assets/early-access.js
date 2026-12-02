(function () {
  "use strict";
  var API_URL = "https://seitiate-plus-backend-424038820765.us-central1.run.app/api/v1/early-access/apply";
  var STARTING_POINT_LABELS = {
    create_publish: "Create & publish",
    build_business: "Build & partner"
  };

  function bindEarlyAccessForm() {
    var form = document.getElementById("early-access-form");
    var statusEl = document.getElementById("access-status");
    var submitBtn = document.getElementById("ea-submit");
    if (!form || !statusEl || !submitBtn) return;
    if (form.getAttribute("data-bound") === "1") return;

    // Support legacy ?plan= links gracefully without hardcoding app names.
    var planParam = (new URLSearchParams(window.location.search).get("plan") || "").trim().toLowerCase();
    if (planParam === "max" || planParam === "build" || planParam === "build_business" || planParam === "partner") {
      var buildRadio = form.querySelector('input[name="starting_point"][value="build_business"]');
      if (buildRadio) buildRadio.checked = true;
    } else if (planParam === "pro" || planParam === "publish" || planParam === "create_publish") {
      var publishRadio = form.querySelector('input[name="starting_point"][value="create_publish"]');
      if (publishRadio) publishRadio.checked = true;
    }

    function showStatus(kind, text) {
      statusEl.hidden = false;
      statusEl.className = "access-status-box " + (kind === "error" ? "is-error" : "is-success");
      statusEl.setAttribute("role", kind === "error" ? "alert" : "status");
      statusEl.textContent = text;
      if (typeof statusEl.scrollIntoView === "function") {
        statusEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }

    function extractErrorMessage(data, fallback) {
      if (!data || typeof data !== "object") return fallback;
      var detail = data.detail;
      if (typeof detail === "string" && detail.trim()) return detail.trim();
      if (detail && typeof detail === "object" && typeof detail.message === "string" && detail.message.trim()) {
        return detail.message.trim();
      }
      if (Array.isArray(detail) && detail.length && detail[0] && typeof detail[0].msg === "string") {
        return detail[0].msg;
      }
      if (typeof data.message === "string" && data.message.trim()) return data.message.trim();
      return fallback;
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      statusEl.hidden = true;

      var nameEl = document.getElementById("ea-name");
      var emailEl = document.getElementById("ea-email");
      var orgEl = document.getElementById("ea-org");
      var roleEl = document.getElementById("ea-role");
      var useCaseEl = document.getElementById("ea-use-case");
      var partnershipEl = document.getElementById("ea-partnership");
      var selectedRadio = form.querySelector('input[name="starting_point"]:checked');

      var displayName = (nameEl && nameEl.value ? nameEl.value : "").trim();
      var email = (emailEl && emailEl.value ? emailEl.value : "").trim();
      var organization = (orgEl && orgEl.value ? orgEl.value : "").trim();
      var role = (roleEl && roleEl.value ? roleEl.value : "").trim();
      var useCase = (useCaseEl && useCaseEl.value ? useCaseEl.value : "").trim();
      var partnership = Boolean(partnershipEl && partnershipEl.checked);
      var startingPoint = selectedRadio && selectedRadio.value ? selectedRadio.value : "create_publish";

      if (!displayName) {
        showStatus("error", "Please enter your name before submitting.");
        if (nameEl) nameEl.focus();
        return;
      }
      if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        showStatus("error", "Please enter a valid email address.");
        if (emailEl) emailEl.focus();
        return;
      }

      var tags = ["[Ladder: " + (STARTING_POINT_LABELS[startingPoint] || startingPoint) + "]"];
      if (partnership) tags.push("[Partnership inquiry]");
      var composedUseCase = useCase ? tags.join(" ") + " " + useCase : tags.join(" ");

      var payload = {
        product: "platform",
        display_name: displayName,
        email: email,
        organization: organization || null,
        role: role || null,
        use_case: composedUseCase,
        metadata: {
          source: "seitiate.com/early-access",
          starting_point: startingPoint,
          partnership_inquiry: partnership
        }
      };

      submitBtn.disabled = true;
      submitBtn.textContent = "Submitting…";

      fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(payload)
      })
        .then(function (resp) {
          return resp.text().then(function (raw) {
            var data = null;
            try { data = raw ? JSON.parse(raw) : null; } catch (_e) { data = null; }
            return { ok: resp.ok, status: resp.status, data: data };
          });
        })
        .then(function (res) {
          if (res.ok || res.status === 201) {
            var refText = res.data && res.data.application_id
              ? " Reference: " + String(res.data.application_id).slice(0, 8) + "."
              : "";
            form.reset();
            showStatus(
              "success",
              "Application received — your request is now in our review queue." +
                refText +
                " Once approved, we’ll email your personal link to set your password and sign in at seitiate.app."
            );
            return;
          }
          if (res.status === 409) {
            showStatus(
              "success",
              "We already have a pending application for that email. We’ll email your personal access link as soon as it’s approved."
            );
            return;
          }
          showStatus(
            "error",
            extractErrorMessage(
              res.data,
              "We could not submit your application right now (HTTP " + res.status + "). Please check your details and try again."
            )
          );
        })
        .catch(function () {
          showStatus(
            "error",
            "We could not reach the application service right now. Please try again in a moment."
          );
        })
        .finally(function () {
          submitBtn.disabled = false;
          submitBtn.textContent = "Request early access ↗";
        });
    });

    submitBtn.disabled = false;
    form.setAttribute("data-bound", "1");
    window.__seitiateEarlyAccessBound = true;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindEarlyAccessForm);
  } else {
    bindEarlyAccessForm();
  }
})();
