<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Ancla de tiempo en milisegundos para el Cine Sincronizado.
     * La columna `state_updated_at` (TIMESTAMP) solo guarda segundos y generaba
     * hasta ±1 s de error en la posición estimada que recibía cada participante.
     */
    public function up(): void
    {
        if (! Schema::hasTable('private_chat_theater_states')) {
            return;
        }

        if (! Schema::hasColumn('private_chat_theater_states', 'state_updated_ms')) {
            Schema::table('private_chat_theater_states', function (Blueprint $table) {
                $table->unsignedBigInteger('state_updated_ms')->nullable()->after('state_updated_at');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('private_chat_theater_states') && Schema::hasColumn('private_chat_theater_states', 'state_updated_ms')) {
            Schema::table('private_chat_theater_states', function (Blueprint $table) {
                $table->dropColumn('state_updated_ms');
            });
        }
    }
};
