(function () {
  function initPolandMap(onPick) {
    const map = L.map("poland-map", {
      zoomControl: true
    }).setView([52.1, 19.4], 6);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: "&copy; OpenStreetMap"
    }).addTo(map);

    const bounds = L.latLngBounds([48.8, 13.8], [55.2, 24.6]);
    map.setMaxBounds(bounds.pad(0.25));

    let marker = L.marker([52.2297, 21.0122]).addTo(map);

    map.on("click", function (event) {
      const lat = Number(event.latlng.lat.toFixed(4));
      const lng = Number(event.latlng.lng.toFixed(4));

      if (!bounds.contains(event.latlng)) {
        return;
      }

      marker.setLatLng([lat, lng]);
      onPick(lat, lng);
    });

    return {
      setMarker(lat, lng) {
        marker.setLatLng([lat, lng]);
        map.panTo([lat, lng]);
      }
    };
  }

  window.initPolandMap = initPolandMap;
})();
